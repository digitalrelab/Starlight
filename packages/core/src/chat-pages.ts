import {
  type ChatFileError,
  type ChatId,
  FileId,
  type PagePreview,
  type PagePreviewFailed,
  type StoredPage,
} from "@starlight/contracts";
import { Context, Data, Effect, Layer, type Scope } from "effect";
import { ChatFiles } from "./chat-files.ts";
import { type ChatFileFailed, PagePreviews } from "./ports.ts";
import { encodeText } from "./text.ts";

export class PageNotReady extends Data.TaggedError("PageNotReady")<{ readonly message: string }> {}

const NOT_STARTED = "No page with this ID is waiting to be shown. Start one with start_page.";
const NOT_CREATED = "This page has nothing to show yet. Create it with create_page.";

export interface TurnPages {
  readonly start: (id: string) => Effect.Effect<void>;
  readonly create: (
    id: string,
    html: string,
    width: number,
  ) => Effect.Effect<PagePreview, PageNotReady | ChatFileError | ChatFileFailed | PagePreviewFailed>;
  readonly show: (id: string) => Effect.Effect<void, PageNotReady>;
}

export class ChatPages extends Context.Service<
  ChatPages,
  {
    readonly forTurn: (
      chatId: ChatId,
      onShow: (id: string, page: StoredPage) => Effect.Effect<void>,
    ) => Effect.Effect<TurnPages, never, Scope.Scope>;
  }
>()("@starlight/core/ChatPages") {
  static readonly layer = Layer.effect(ChatPages)(
    Effect.gen(function* () {
      const files = yield* ChatFiles;
      const previews = yield* PagePreviews;

      return ChatPages.of({
        forTurn: Effect.fnUntraced(function* (chatId, onShow) {
          const pages = new Map<string, StoredPage | null>();
          const discard = (page: StoredPage | null) =>
            page ? files.remove(chatId, [page.file]) : Effect.void;

          yield* Effect.addFinalizer(() => Effect.forEach([...pages.values()], discard, { discard: true }));

          const find = Effect.fnUntraced(function* (id: string) {
            const page = pages.get(id);
            return page === undefined ? yield* new PageNotReady({ message: NOT_STARTED }) : page;
          });

          return {
            start: (id) => Effect.sync(() => void pages.set(id, null)),
            create: Effect.fn("ChatPages.create")(function* (id, html, width) {
              const previous = yield* find(id);
              const file = FileId.generate();
              const content = yield* encodeText(html);
              const preview = yield* files.add(chatId, [{ id: file, type: "text/html", content }]).pipe(
                Effect.andThen(files.source(chatId, file)),
                Effect.flatMap(({ token }) => previews.render(token, width)),
                Effect.onError(() => files.remove(chatId, [file])),
              );
              pages.set(id, { file, height: preview.height });
              yield* discard(previous);
              return preview;
            }),
            show: Effect.fn("ChatPages.show")(function* (id) {
              const page = yield* find(id);
              if (!page) return yield* new PageNotReady({ message: NOT_CREATED });
              pages.delete(id);
              yield* onShow(id, page);
            }, Effect.uninterruptible),
          };
        }),
      });
    }),
  );
}
