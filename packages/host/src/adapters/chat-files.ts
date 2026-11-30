import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join, parse } from "node:path";
import { localRef } from "@starlight/contracts";
import { ChatFileFailed, ChatFileStore, type ChatFileType } from "@starlight/core";
import { Effect, Layer } from "effect";

const EXTENSIONS: Readonly<Record<ChatFileType, string>> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "text/html": ".html",
};

const attempt = (task: () => Promise<void>) =>
  Effect.tryPromise({ try: task, catch: (cause) => new ChatFileFailed({ cause }) });

export const ChatFileStoreLive = (root: string) => {
  const folderOf = (chatId: string) => join(root, chatId);
  return Layer.succeed(ChatFileStore)({
    locate: (chatId, file) =>
      Effect.promise(async () => {
        const folder = folderOf(chatId);
        const names = await readdir(folder).catch((): Array<string> => []);
        return localRef(join(folder, names.find((name) => parse(name).name === file) ?? file));
      }),
    add: (chatId, file, type, content) =>
      attempt(async () => {
        const folder = folderOf(chatId);
        await mkdir(folder, { recursive: true });
        await writeFile(join(folder, file + EXTENSIONS[type]), content, { flag: "wx" });
      }),
    remove: ({ id }) => attempt(() => rm(id, { force: true })),
    removeAll: (chatId) => attempt(() => rm(folderOf(chatId), { recursive: true, force: true })),
  });
};
