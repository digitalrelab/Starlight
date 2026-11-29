import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { EntryId, LocalSource } from "@starlight/contracts";
import { ChatImageFailed, ChatImageStore } from "@starlight/core";
import { Effect, Layer } from "effect";

const attempt = (task: () => Promise<void>) =>
  Effect.tryPromise({ try: task, catch: (cause) => new ChatImageFailed({ cause }) });

export const ChatImageStoreLive = (root: string) => {
  const pathOf = (chat: string, image: string) => join(root, chat, `${image}.png`);
  return Layer.succeed(ChatImageStore)({
    locate: (chat, image) => ({ source: LocalSource, id: EntryId.make(pathOf(chat, image)) }),
    add: (chat, image, content) =>
      attempt(async () => {
        const path = pathOf(chat, image);
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, content, { flag: "wx" });
      }),
    remove: (chat) => attempt(() => rm(join(root, chat), { recursive: true, force: true })),
  });
};
