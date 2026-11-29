import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { EntryId, LocalSource } from "@starlight/contracts";
import { ChatImageFailed, ChatImageStore } from "@starlight/core";
import { Effect, Layer } from "effect";

const attempt = (task: () => Promise<void>) =>
  Effect.tryPromise({ try: task, catch: (cause) => new ChatImageFailed({ cause }) });

export const ChatImageStoreLive = (root: string) => {
  const folderOf = (chatId: string) => join(root, chatId);
  const pathOf = (chatId: string, image: string) => join(folderOf(chatId), `${image}.png`);
  return Layer.succeed(ChatImageStore)({
    locate: (chatId, image) => ({ source: LocalSource, id: EntryId.make(pathOf(chatId, image)) }),
    add: (chatId, image, content) =>
      attempt(async () => {
        await mkdir(folderOf(chatId), { recursive: true });
        await writeFile(pathOf(chatId, image), content, { flag: "wx" });
      }),
    remove: (chatId) => attempt(() => rm(folderOf(chatId), { recursive: true, force: true })),
  });
};
