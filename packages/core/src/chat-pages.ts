import {
  type ChatFileError,
  type ChatId,
  FileId,
  type PagePreview,
  type PagePreviewFailed,
} from "@starlight/contracts";
import { Context, Effect, Layer, Semaphore } from "effect";
import { ChatFiles } from "./chat-files.ts";
import { type ChatFileFailed, PagePreviews } from "./ports.ts";
import { encodeText } from "./text.ts";

const PREVIEW_CONCURRENCY = 2;

export interface CreatedPage extends PagePreview {
  readonly id: FileId;
}

export class ChatPages extends Context.Service<
  ChatPages,
  {
    readonly create: (
      chatId: ChatId,
      html: string,
      width: number,
    ) => Effect.Effect<CreatedPage, ChatFileError | ChatFileFailed | PagePreviewFailed>;
    readonly check: (chatId: ChatId, page: FileId) => Effect.Effect<void, ChatFileError>;
  }
>()("@starlight/core/ChatPages") {
  static readonly layer = Layer.effect(ChatPages)(
    Effect.gen(function* () {
      const files = yield* ChatFiles;
      const previews = yield* PagePreviews;
      const limit = yield* Semaphore.make(PREVIEW_CONCURRENCY);

      return ChatPages.of({
        create: Effect.fn("ChatPages.create")(function* (chatId, html, width) {
          const id = FileId.generate();
          const content = yield* encodeText(html);
          return yield* files.add(chatId, [{ id, type: "text/html", content }]).pipe(
            Effect.andThen(files.source(chatId, id)),
            Effect.flatMap(({ token }) => limit.withPermit(previews.render(token, width))),
            Effect.map((preview) => ({ ...preview, id })),
            Effect.onError(() => files.remove(chatId, [id])),
          );
        }),
        check: Effect.fn("ChatPages.check")((chatId, page) => Effect.asVoid(files.open(chatId, page))),
      });
    }),
  );
}
