import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join, parse } from "node:path";
import { type ChatImageType, localRef } from "@starlight/contracts";
import { ChatImageFailed, ChatImageStore } from "@starlight/core";
import { Effect, Layer } from "effect";

const EXTENSIONS: Readonly<Record<ChatImageType, string>> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

const attempt = (task: () => Promise<void>) =>
  Effect.tryPromise({ try: task, catch: (cause) => new ChatImageFailed({ cause }) });

export const ChatImageStoreLive = (root: string) => {
  const folderOf = (chatId: string) => join(root, chatId);
  return Layer.succeed(ChatImageStore)({
    locate: (chatId, image) =>
      Effect.promise(async () => {
        const folder = folderOf(chatId);
        const names = await readdir(folder).catch((): Array<string> => []);
        return localRef(join(folder, names.find((name) => parse(name).name === image) ?? image));
      }),
    add: (chatId, image, type, content) =>
      attempt(async () => {
        const folder = folderOf(chatId);
        await mkdir(folder, { recursive: true });
        await writeFile(join(folder, image + EXTENSIONS[type]), content, { flag: "wx" });
      }),
    remove: ({ id }) => attempt(() => rm(id, { force: true })),
    removeAll: (chatId) => attempt(() => rm(folderOf(chatId), { recursive: true, force: true })),
  });
};
