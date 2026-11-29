import {
  type Entry,
  fileKindOf,
  mediaTypeOf,
  PathNotFound,
  type ProjectId,
  referenceUrl,
} from "@starlight/contracts";
import { Clock, Effect, Option, Schema } from "effect";
import { Base64 } from "effect/encoding";
import { Entries } from "#entries.ts";
import { Files, type OpenedFile } from "#files.ts";
import { type AgentToolResult, PdfText } from "#ports.ts";
import { Projects } from "#projects.ts";
import { References } from "#references.ts";
import { EntrySearch } from "#search.ts";
import { decodeText } from "#text.ts";
import { AgentFilters, conditionOf } from "./filters.ts";
import { linkTo, markdownLink, phrase, plain, refOfLink, text, tool } from "./tool.ts";

const READ_LIMIT = 4 * 1024 * 1024;
const IMAGE_LIMIT = 3.75 * 1024 * 1024;
const RENDITION_SIZES = [2048, 1024];
const PDF_LIMIT = 32 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const BINARY_PROBE = 8000;
const LINE_LIMIT = 2000;
const LIST_LIMIT = 500;
const SEARCH_LIMIT = 100;

export const FILE_INSTRUCTIONS =
  "This chat belongs to a project. You can read the project's files. A file or folder is linked by its path in the project, which starts with one of the project's folders, like [notes.md](Docs/notes.md). Pass the link to read_file or list_folder. Call search_files to find files and folders, or list_folder without a link to see the project's folders. When you mention a file or folder, link to it the same way, copying the path exactly. To show the user an image from the project, embed it on a line of its own, like ![Logo](Docs/logo.png). You don't have to read it first. Show images when the user asks to see them or when seeing them helps. Link to every other kind of file; images from the web can't be shown.";

const image = (mediaType: string, content: Uint8Array): AgentToolResult => ({
  content: [{ _tag: "Image", mediaType, data: Base64.encode(content) }],
  failed: false,
});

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
    const decoded = yield* decodeText(content);
    return excerpt(decoded, offset, limit, file.entry.size > content.length);
  });

const Line = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));

export const makeFileTools = Effect.gen(function* () {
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

  const entryOf = (projectId: ProjectId, link: string) =>
    refOfLink(link, (path) => resolveInside(projectId, path));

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

  return [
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
      ({ workingProjectId }, { link }) =>
        link === undefined
          ? Effect.succeed(phrase("List", "the project’s folders"))
          : Effect.map(linked(workingProjectId, link, "a folder"), (folder) => phrase("List", folder)),
      ({ workingProjectId }, { link }) =>
        Effect.gen(function* () {
          const directory = link === undefined ? null : yield* entryOf(workingProjectId, link);
          const listing = yield* entries.list(workingProjectId, directory);
          const visible = listing.entries.filter((entry) => !entry.hidden);
          if (visible.length === 0) return text("The folder is empty.");
          const more = visible.length - LIST_LIMIT;
          return yield* itemize(
            workingProjectId,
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
      (_chat, { name = "" }) =>
        Effect.succeed(
          name.trim() === "" ? phrase("Search", "the project’s files") : phrase("Search for", plain(name)),
        ),
      ({ workingProjectId }, { name = "", ...filters }) =>
        Effect.gen(function* () {
          const where = conditionOf(filters, yield* Clock.currentTimeMillis);
          if (name.trim() === "" && where === null) return text("Search by name, filters or both.", true);
          const found = yield* search.searchProject(workingProjectId, {
            text: name,
            where,
            includeHidden: false,
            limit: SEARCH_LIMIT + 1,
          });
          if (found.length === 0) return text("Nothing found.");
          return yield* itemize(
            workingProjectId,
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
        offset: Schema.optionalKey(Line.annotate({ description: "The line to start at, counting from 1." })),
        limit: Schema.optionalKey(
          Line.annotate({ description: `How many lines to read, ${LINE_LIMIT} at most.` }),
        ),
      }),
      ({ workingProjectId }, { link, offset = 1 }) =>
        Effect.map(linked(workingProjectId, link, "a file"), (file) =>
          phrase("Read", offset === 1 ? file : `${file} from line ${offset}`),
        ),
      ({ workingProjectId }, { link, offset = 1, limit = LINE_LIMIT }) =>
        Effect.gen(function* () {
          const file = yield* files.open(workingProjectId, yield* entryOf(workingProjectId, link));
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
});
