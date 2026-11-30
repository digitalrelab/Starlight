import {
  type ChatFileError,
  type ChatId,
  FileId,
  type PagePart,
  type PagePreview,
  type StoredPage,
} from "@starlight/contracts";
import { Context, Data, Effect, Layer, type Scope } from "effect";
import { ChatFiles } from "./chat-files.ts";
import { type ChatFileFailed, PagePreviews } from "./ports.ts";
import { decodeText, encodeText } from "./text.ts";
import { applyEdits, type TextEdit, type TextEditFailed } from "./text-edits.ts";

const MAX_HTML_LENGTH = 512 * 1024;

class PageFailed extends Data.TaggedError("PageFailed")<{ readonly message: string }> {}

const NOT_STARTED = "No page with this ID is waiting to be shown. Start one with start_page.";
const NOT_CREATED = "This page is empty. Create it with create_page.";
const NOT_CHECKED =
  "This page's latest version hasn't passed its check. If the check failed, fix the page with edit_page.";
const KEPT = "This version is kept, so fix it with edit_page.";
const TOO_LONG = `The page is too long. It can have up to ${MAX_HTML_LENGTH} characters.`;

const notShown = (id: string) =>
  `This chat has no shown page with the ID ${id}. Call read_page without an ID to list them.`;

interface StartedPage {
  readonly html: string | null;
  readonly checked: StoredPage | null;
}

interface ShownPage extends StoredPage, Pick<PagePart, "id" | "title"> {}

type Preview = Effect.Effect<PagePreview, PageFailed | TextEditFailed | ChatFileError | ChatFileFailed>;

export interface TurnPages {
  readonly start: (id: string) => Effect.Effect<void>;
  readonly copy: (id: string, from: string) => Effect.Effect<void, PageFailed | ChatFileError>;
  readonly write: (id: string, html: string, width: number) => Preview;
  readonly edit: (id: string, edits: ReadonlyArray<TextEdit>, width: number) => Preview;
  readonly read: (id: string) => Effect.Effect<string, PageFailed | ChatFileError>;
  readonly show: (id: string) => Effect.Effect<void, PageFailed>;
  readonly shown: Effect.Effect<ReadonlyArray<ShownPage>>;
}

interface TurnOptions {
  readonly pages: Effect.Effect<ReadonlyArray<PagePart>>;
  readonly onShow: (id: string, page: StoredPage) => Effect.Effect<void>;
}

export class ChatPages extends Context.Service<
  ChatPages,
  {
    readonly forTurn: (chatId: ChatId, options: TurnOptions) => Effect.Effect<TurnPages, never, Scope.Scope>;
  }
>()("@starlight/core/ChatPages") {
  static readonly layer = Layer.effect(ChatPages)(
    Effect.gen(function* () {
      const files = yield* ChatFiles;
      const previews = yield* PagePreviews;

      return ChatPages.of({
        forTurn: Effect.fnUntraced(function* (chatId, { pages, onShow }) {
          const started = new Map<string, StartedPage>();
          const unshown = new Set<FileId>();

          yield* Effect.addFinalizer(() => files.remove(chatId, [...unshown]));

          const shown = Effect.map(pages, (all) =>
            all.flatMap(({ id, title, state }): Array<ShownPage> =>
              state._tag === "Ready" ? [{ id, title, file: state.file, height: state.height }] : [],
            ),
          );

          const fail = (message: string) => Effect.fail(new PageFailed({ message }));

          const findStarted = (id: string) => {
            const page = started.get(id);
            return page ? Effect.succeed(page) : fail(NOT_STARTED);
          };

          const open = Effect.fnUntraced(function* (id: string) {
            const page = (yield* shown).find((each) => each.id === id);
            if (!page) return yield* fail(notShown(id));
            const { file, height } = page;
            const { read } = yield* files.open(chatId, file);
            return { html: yield* Effect.flatMap(read, decodeText), checked: { file, height } };
          });

          const write = Effect.fn("ChatPages.write")(function* (id: string, html: string, width: number) {
            yield* findStarted(id);
            if (html.length > MAX_HTML_LENGTH) return yield* fail(TOO_LONG);
            const page: StartedPage = { html, checked: null };
            started.set(id, page);
            const file = FileId.generate();
            unshown.add(file);
            yield* files.add(chatId, [{ id: file, type: "text/html", content: yield* encodeText(html) }]);
            const { token } = yield* files.source(chatId, file);
            const preview = yield* previews
              .render(token, width)
              .pipe(Effect.catch(({ message }) => fail(`${message} ${KEPT}`)));
            if (started.get(id) === page)
              started.set(id, { html, checked: { file, height: preview.chatHeight } });
            return preview;
          });

          return {
            shown,
            write,
            start: (id) => Effect.sync(() => void started.set(id, { html: null, checked: null })),
            copy: (id, from) => Effect.map(open(from), (page) => void started.set(id, page)),
            edit: Effect.fn("ChatPages.edit")(function* (id, edits, width) {
              const { html } = yield* findStarted(id);
              if (html === null) return yield* fail(NOT_CREATED);
              return yield* write(id, yield* applyEdits(html, edits), width);
            }),
            read: Effect.fn("ChatPages.read")(function* (id) {
              const { html } = started.get(id) ?? (yield* open(id));
              return html ?? (yield* fail(NOT_CREATED));
            }),
            show: Effect.fn("ChatPages.show")(function* (id) {
              const { html, checked } = yield* findStarted(id);
              if (!checked) return yield* fail(html === null ? NOT_CREATED : NOT_CHECKED);
              started.delete(id);
              unshown.delete(checked.file);
              yield* onShow(id, checked);
            }, Effect.uninterruptible),
          };
        }),
      });
    }),
  );
}
