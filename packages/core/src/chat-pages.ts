import {
  type ChatFileError,
  type ChatId,
  FileId,
  type PagePart,
  type PagePreview,
  type PagePreviewFailed,
  type StoredPage,
} from "@starlight/contracts";
import { Context, Data, Effect, Layer, Option, type Scope } from "effect";
import { ChatFiles } from "./chat-files.ts";
import { type ChatFileFailed, PagePreviews } from "./ports.ts";
import { decodeText, encodeText } from "./text.ts";
import { applyEdits, type TextEdit, type TextEditFailed } from "./text-edits.ts";

const MAX_HTML_LENGTH = 512 * 1024;

class PageUnavailable extends Data.TaggedError("PageUnavailable")<{ readonly message: string }> {}

const NOT_STARTED = "No page with this ID is waiting to be shown. Start one with start_page.";
const NOT_CREATED = "This page is empty. Create it with create_page.";
const NOT_CHECKED = "This page's latest version hasn't passed its check. Fix it with edit_page.";
const NOT_FOUND = "This chat has no page with this ID. Call read_page without an ID to list its pages.";
const TOO_LONG = `The page is too long. Keep it under ${MAX_HTML_LENGTH} characters.`;

interface StartedPage {
  readonly html: string | null;
  readonly checked: StoredPage | null;
}

const EMPTY: StartedPage = { html: null, checked: null };

interface ShownPage extends StoredPage, Pick<PagePart, "id" | "title"> {}

type Check = Effect.Effect<
  PagePreview,
  PageUnavailable | TextEditFailed | ChatFileError | ChatFileFailed | PagePreviewFailed
>;

export interface TurnPages {
  readonly start: (id: string) => Effect.Effect<void>;
  readonly startFrom: (id: string, from: string) => Effect.Effect<boolean>;
  readonly write: (id: string, html: string, width: number) => Check;
  readonly edit: (id: string, edits: ReadonlyArray<TextEdit>, width: number) => Check;
  readonly read: (id: string) => Effect.Effect<string, PageUnavailable | ChatFileError>;
  readonly show: (id: string) => Effect.Effect<void, PageUnavailable>;
  readonly shown: Effect.Effect<ReadonlyArray<ShownPage>>;
}

interface TurnOptions {
  readonly parts: Effect.Effect<ReadonlyArray<PagePart>>;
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
        forTurn: Effect.fnUntraced(function* (chatId, { parts, onShow }) {
          const started = new Map<string, StartedPage>();
          const unshown = new Set<FileId>();

          yield* Effect.addFinalizer(() => files.remove(chatId, [...unshown]));

          const shown = Effect.map(parts, (all) =>
            all.flatMap(({ id, title, state }): Array<ShownPage> =>
              state._tag === "Ready" ? [{ id, title, file: state.file, height: state.height }] : [],
            ),
          );

          const unavailable = (message: string) => Effect.fail(new PageUnavailable({ message }));

          const findStarted = (id: string) => {
            const page = started.get(id);
            return page ? Effect.succeed(page) : unavailable(NOT_STARTED);
          };

          const open = Effect.fnUntraced(function* (id: string) {
            const page = (yield* shown).find((each) => each.id === id);
            if (!page) return yield* unavailable(NOT_FOUND);
            const { file, height } = page;
            const { read } = yield* files.open(chatId, file);
            return { html: yield* Effect.flatMap(read, decodeText), checked: { file, height } };
          });

          const write = Effect.fn("ChatPages.write")(function* (id: string, html: string, width: number) {
            yield* findStarted(id);
            if (html.length > MAX_HTML_LENGTH) return yield* unavailable(TOO_LONG);
            const page: StartedPage = { html, checked: null };
            started.set(id, page);
            const file = FileId.generate();
            unshown.add(file);
            yield* files.add(chatId, [{ id: file, type: "text/html", content: yield* encodeText(html) }]);
            const { token } = yield* files.source(chatId, file);
            const preview = yield* previews.render(token, width);
            if (started.get(id) === page)
              started.set(id, { html, checked: { file, height: preview.chatHeight } });
            return preview;
          });

          return {
            shown,
            write,
            start: (id) => Effect.sync(() => void started.set(id, EMPTY)),
            startFrom: Effect.fn("ChatPages.startFrom")(function* (id, from) {
              const source = yield* Effect.option(open(from));
              started.set(
                id,
                Option.getOrElse(source, () => EMPTY),
              );
              return Option.isSome(source);
            }),
            edit: Effect.fn("ChatPages.edit")(function* (id, edits, width) {
              const { html } = yield* findStarted(id);
              if (html === null) return yield* unavailable(NOT_CREATED);
              return yield* write(id, yield* applyEdits(html, edits), width);
            }),
            read: Effect.fn("ChatPages.read")(function* (id) {
              const { html } = started.get(id) ?? (yield* open(id));
              return html ?? (yield* unavailable(NOT_CREATED));
            }),
            show: Effect.fn("ChatPages.show")(function* (id) {
              const { html, checked } = yield* findStarted(id);
              if (!checked) return yield* unavailable(html === null ? NOT_CREATED : NOT_CHECKED);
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
