import {
  type Entry,
  fileKindOf,
  linkTargetOf,
  mediaTypeOf,
  PathNotFound,
  type ProjectId,
  referenceUrl,
  relativeUrlOf,
} from "@starlight/contracts";
import { Clock, Context, Data, Effect, Layer, Option, Schema, Stream } from "effect";
import { Base64 } from "effect/encoding";
import { AgentFilters, conditionOf } from "./agent-filters.ts";
import { Entries } from "./entries.ts";
import { Files, type OpenedFile } from "./files.ts";
import { type AgentToolkit, type AgentToolResult, PdfText } from "./ports.ts";
import { Projects } from "./projects.ts";
import { References } from "./references.ts";
import { EntrySearch } from "./search.ts";

const READ_LIMIT = 4 * 1024 * 1024;
const IMAGE_LIMIT = 3.75 * 1024 * 1024;
const RENDITION_SIZES = [2048, 1024];
const PDF_LIMIT = 32 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const BINARY_PROBE = 8000;
const LINE_LIMIT = 2000;
const LIST_LIMIT = 500;
const SEARCH_LIMIT = 100;

const INSTRUCTIONS =
  "This chat belongs to a project. You can read the project's files but not change them. A file or folder is linked by its path in the project, which starts with one of the project's folders, like [notes.md](Docs/notes.md). Pass the link to read_file or list_folder. Call search_files to find files and folders, or list_folder without a link to see the project's folders. When you mention a file or folder, link to it the same way, copying the path exactly. To show the user an image from the project, put an embed like ![Logo](Docs/logo.png) on a line of its own. You don't have to read an image to show it. Show images when the user asks to see them or when seeing them helps. Only images can be embedded; link to every other kind of file. Images from the web can't be shown.";

class ToolFailed extends Data.TaggedError("ToolFailed")<{ readonly message: string }> {}

const text = (value: string, failed = false): AgentToolResult => ({
  content: [{ _tag: "Text", text: value }],
  failed,
});

const image = (mediaType: string, content: Uint8Array): AgentToolResult => ({
  content: [{ _tag: "Image", mediaType, data: Base64.encode(content) }],
  failed: false,
});

const plain = (value: string) =>
  value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[!-/:-@[-`{-~]/g, "\\$&");

const markdownLink = (label: string, url: string) => `[${label.replace(/[[\]\\]/g, "\\$&")}](${url})`;

const linkTo = (name: string, path: string) => markdownLink(name, relativeUrlOf(path));

const describe = (entry: Entry, path: string) =>
  entry.kind === "directory"
    ? `- ${linkTo(entry.name, path)}: folder`
    : `- ${linkTo(entry.name, path)}: ${entry.size} bytes, modified ${new Date(entry.modifiedAt).toISOString()}`;

const excerpt = (content: string, offset: number, limit: number, truncated: boolean) => {
  if (content === "") return text("The file is empty.");
  const lines = content.replace(/\n$/, "").split("\n");
  if (offset > lines.length) return text(`The file has ${lines.length} lines.`, true);
  const shown = lines.slice(offset - 1, offset - 1 + Math.min(limit, LINE_LIMIT));
  const last = offset - 1 + shown.length;
  const notes = [
    ...(offset > 1 || last < lines.length ? [`Lines ${offset}–${last} of ${lines.length}.`] : []),
    ...(last < lines.length ? [`Call read_file with offset ${last + 1} to continue.`] : []),
    ...(truncated ? [`Only the first ${READ_LIMIT} bytes of the file can be read.`] : []),
  ];
  return text(notes.length === 0 ? shown.join("\n") : `${shown.join("\n")}\n\n[${notes.join(" ")}]`);
};

const viewImage = (file: OpenedFile) =>
  Effect.gen(function* () {
    const { name, size } = file.entry;
    const mediaType = mediaTypeOf(name);
    if (mediaType !== undefined && IMAGE_TYPES.has(mediaType) && size <= IMAGE_LIMIT)
      return image(mediaType, yield* file.read(size));
    for (const pixels of RENDITION_SIZES) {
      const rendition = yield* file.rendition(pixels);
      if (Option.isNone(rendition)) return text("Starlight can't show this image.", true);
      if (rendition.value.content.length <= IMAGE_LIMIT)
        return image(rendition.value.mediaType, rendition.value.content);
    }
    return text("The image is too large to view.", true);
  });

const readText = (file: OpenedFile, offset: number, limit: number) =>
  Effect.gen(function* () {
    const content = yield* file.read(READ_LIMIT);
    if (content.subarray(0, BINARY_PROBE).includes(0))
      return text("Starlight can't read this kind of file.", true);
    const decoded = yield* Stream.mkString(Stream.decodeText(Stream.succeed(content)));
    return excerpt(decoded, offset, limit, file.entry.size > content.length);
  });

const STRICT = { onExcessProperty: "error" } as const;

const tool = <A>(
  name: string,
  description: string,
  input: Schema.Codec<A, unknown>,
  title: (projectId: ProjectId, input: A) => Effect.Effect<string>,
  use: (projectId: ProjectId, input: A) => Effect.Effect<AgentToolResult, { readonly message: string }>,
) => {
  const decode = Schema.decodeUnknownEffect(input, STRICT);
  return {
    name,
    description,
    parameters: Schema.toJsonSchemaDocument(input, STRICT).schema,
    call: (projectId: ProjectId, raw: unknown) =>
      decode(raw).pipe(
        Effect.flatMap((decoded) => use(projectId, decoded)),
        Effect.catch((error) => Effect.succeed(text(error.message, true))),
      ),
    title: (projectId: ProjectId, raw: unknown) =>
      decode(raw).pipe(
        Effect.flatMap((decoded) => title(projectId, decoded)),
        Effect.option,
      ),
  };
};

const Line = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));

export class AgentTools extends Context.Service<
  AgentTools,
  { readonly forProject: (projectId: ProjectId) => AgentToolkit }
>()("@starlight/core/AgentTools") {
  static readonly layer = Layer.effect(AgentTools)(
    Effect.gen(function* () {
      const entries = yield* Entries;
      const files = yield* Files;
      const projects = yield* Projects;
      const references = yield* References;
      const search = yield* EntrySearch;
      const pdf = yield* PdfText;

      const resolveInside = Effect.fnUntraced(function* (projectId: ProjectId, path: string) {
        const ref = yield* references.resolve({ _tag: "Project", id: projectId }, path);
        const pathOf = yield* projects.pathsIn(projectId);
        return pathOf(ref) === null ? yield* new PathNotFound({ path }) : ref;
      });

      const entryOf = (projectId: ProjectId, link: string) => {
        const target = linkTargetOf(link);
        switch (target?._tag) {
          case "Entry":
            return Effect.succeed(target.ref);
          case "Path":
            return resolveInside(projectId, target.path);
          default:
            return Effect.fail(new ToolFailed({ message: `Not a link to a file or folder: ${link}` }));
        }
      };

      const itemize = (projectId: ProjectId, entries: ReadonlyArray<Entry>, more: string | null) =>
        Effect.map(projects.pathsIn(projectId), (pathOf) => {
          const lines = entries.flatMap((entry) => {
            const path = pathOf(entry.ref);
            return path === null ? [] : [describe(entry, path)];
          });
          return text([...lines, ...(more === null ? [] : [more])].join("\n"));
        });

      const readPdf = (file: OpenedFile, offset: number, limit: number) =>
        Effect.gen(function* () {
          const { size } = file.entry;
          if (size > PDF_LIMIT) return text(`The PDF is too large to read (${size} bytes).`, true);
          const pages = yield* pdf.pages(yield* file.read(size));
          if (pages.every((page) => page.trim() === "")) return text("The PDF has no text to read.", true);
          const document = pages.map((page, index) => `Page ${index + 1}\n\n${page}`).join("\n\n");
          return excerpt(document, offset, limit, false);
        });

      const linked = (projectId: ProjectId, link: string, fallback: string) =>
        Effect.gen(function* () {
          const ref = yield* entryOf(projectId, link);
          const { entry } = yield* projects.locateEntry(projectId, ref);
          return markdownLink(entry.name, referenceUrl({ _tag: "Entry", ref }));
        }).pipe(Effect.orElseSucceed(() => fallback));

      const tools = [
        tool(
          "list_folder",
          "List the files and folders in one of the project's folders.",
          Schema.Struct({
            link: Schema.optionalKey(
              Schema.String.annotate({
                description: "A link to a folder. Leave it out to list the project's folders.",
              }),
            ),
          }),
          (projectId, { link }) =>
            link === undefined
              ? Effect.succeed("Listed the project’s folders")
              : Effect.map(linked(projectId, link, "a folder"), (folder) => `Listed ${folder}`),
          (projectId, { link }) =>
            Effect.gen(function* () {
              const directory = link === undefined ? null : yield* entryOf(projectId, link);
              const listing = yield* entries.list(projectId, directory);
              const visible = listing.entries.filter((entry) => !entry.hidden);
              if (visible.length === 0) return text("The folder is empty.");
              const more = visible.length - LIST_LIMIT;
              return yield* itemize(
                projectId,
                visible.slice(0, LIST_LIMIT),
                more > 0 ? `…and ${more} more.` : null,
              );
            }),
        ),
        tool(
          "search_files",
          "Find files and folders anywhere inside the project's folders, by name, filters or both. Results match the name and every filter. A name puts the closest matches first; otherwise a color puts the strongest matches first, and any other search puts the newest first. Color and properties only find files Starlight has already processed. For an audio file, all but the duration describe its cover. It doesn't search what files contain, and it leaves out hidden files and names the user excluded from search.",
          Schema.Struct({
            name: Schema.optionalKey(
              Schema.String.annotate({
                description:
                  "Part of a name, without wildcards. Fewer than three characters only match the start of a name.",
              }),
            ),
            ...AgentFilters.fields,
          }),
          (_projectId, { name = "" }) =>
            Effect.succeed(
              name.trim() === "" ? "Searched the project’s files" : `Searched for “${plain(name)}”`,
            ),
          (projectId, { name = "", ...filters }) =>
            Effect.gen(function* () {
              const where = conditionOf(filters, yield* Clock.currentTimeMillis);
              if (name.trim() === "" && where === null) return text("Search by name, filters or both.", true);
              const found = yield* search.searchProject(projectId, {
                text: name,
                where,
                includeHidden: false,
                limit: SEARCH_LIMIT + 1,
              });
              if (found.length === 0) return text("Nothing found.");
              return yield* itemize(
                projectId,
                found.slice(0, SEARCH_LIMIT),
                found.length > SEARCH_LIMIT ? "…and more. Narrow the search to see them." : null,
              );
            }),
        ),
        tool(
          "read_file",
          `Read a text file or a PDF, or view an image, in the project. Text comes back ${LINE_LIMIT} lines at a time.`,
          Schema.Struct({
            link: Schema.String.annotate({ description: "A link to a file." }),
            offset: Schema.optionalKey(
              Line.annotate({ description: "The line to start at, counting from 1." }),
            ),
            limit: Schema.optionalKey(
              Line.annotate({ description: `How many lines to read, ${LINE_LIMIT} at most.` }),
            ),
          }),
          (projectId, { link, offset = 1 }) =>
            Effect.map(linked(projectId, link, "a file"), (file) =>
              offset === 1 ? `Read ${file}` : `Read ${file} from line ${offset}`,
            ),
          (projectId, { link, offset = 1, limit = LINE_LIMIT }) =>
            Effect.gen(function* () {
              const file = yield* files.open(projectId, yield* entryOf(projectId, link));
              switch (fileKindOf(file.entry.name)) {
                case "pdf":
                  return yield* readPdf(file, offset, limit);
                case "image":
                  return yield* viewImage(file);
                default:
                  return yield* readText(file, offset, limit);
              }
            }),
        ),
      ];

      const byName = new Map(tools.map((candidate) => [candidate.name, candidate]));

      const definitions = tools.map(({ name, description, parameters }) => ({
        name,
        description,
        parameters,
      }));

      return AgentTools.of({
        forProject: (projectId) => ({
          instructions: INSTRUCTIONS,
          tools: definitions,
          call: (name, input) =>
            byName.get(name)?.call(projectId, input) ?? Effect.succeed(text(`Unknown tool: ${name}`, true)),
          title: (name, input) => byName.get(name)?.title(projectId, input) ?? Effect.succeedNone,
        }),
      });
    }),
  );
}
