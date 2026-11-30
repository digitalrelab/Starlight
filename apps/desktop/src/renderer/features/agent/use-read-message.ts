import {
  type ChatMessage,
  ChatNotFound,
  entryReference,
  entryTargetOf,
  type FileSource,
  imageLabel,
  imageReference,
  imagesIn,
  isChatImageType,
  type LinkedEntry,
  mediaTypeOf,
  projectBase,
  referenceUrl,
} from "@starlight/client";
import { type FoundLink, linksIn, replaceRanges } from "@starlight/markdown";
import { fetchFile } from "#renderer/features/files/fetch-file.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { isWithinImageLimit } from "#renderer/lib/image-limit.ts";
import { mapConcurrently } from "#renderer/lib/map-concurrently.ts";
import { useReadChatImage } from "./chat-image.ts";
import type { MessageLocation } from "./copied-message.ts";
import { sentTextOf } from "./message-content.ts";

const CONCURRENCY = 3;

export interface ReadMessage {
  readonly text: string;
  readonly images: ReadonlyArray<Blob>;
}

const imageSourceOf = ({ entry, source }: LinkedEntry) =>
  isChatImageType(mediaTypeOf(entry.name)) && isWithinImageLimit(entry) ? source : null;

const readSource = async (source: FileSource) => (await fetchFile(source)).blob();

const relink = ({ label, isImage }: FoundLink, { entry }: LinkedEntry) =>
  `${isImage ? "!" : ""}[${label}](${referenceUrl(entryReference(entry.ref))})`;

export const useReadMessage = (projectId: string | null) => {
  const { queries, queryClient } = useStarlight();
  const readChatImage = useReadChatImage();

  const findChat = (chatId: string) =>
    queryClient.fetchQuery(queries.chat(chatId)).catch((error: unknown) => {
      if (error instanceof ChatNotFound) return null;
      throw error;
    });

  return async ({ chatId, messageId }: MessageLocation): Promise<ReadMessage | null> => {
    const detail = await findChat(chatId);
    const message: ChatMessage | undefined = detail?.messages.find(({ id }) => id === messageId);
    if (!detail || !message) return null;
    const { chat } = detail;
    const base = projectBase(chat.workingProjectId ?? chat.projectId);
    const isElsewhere = chat.projectId !== projectId;
    const text = sentTextOf(message);
    const reads = imagesIn(message.parts).map(
      ({ file }) =>
        () =>
          readChatImage(chatId, file),
    );

    const links = linksIn(text).flatMap((link) => {
      const target = entryTargetOf(link.url);
      if (!target) return [];
      const isEmbed = link.isImage && message.role === "assistant";
      const moves = isElsewhere && target._tag === "Path";
      return isEmbed || moves ? [{ link, target, isEmbed, moves }] : [];
    });
    const located = await mapConcurrently(links, CONCURRENCY, async (found) => ({
      ...found,
      linked: await queryClient.fetchQuery(queries.linkedEntry(base, found.target)),
    }));
    const replacements = located.flatMap(({ link, isEmbed, moves, linked }) => {
      if (!linked) return [];
      const { from, to } = link;
      const source = isEmbed ? imageSourceOf(linked) : null;
      if (source) {
        const position = reads.push(() => readSource(source));
        return [{ from, to, text: imageReference(imageLabel(position - 1), String(position)) }];
      }
      return moves ? [{ from, to, text: relink(link, linked) }] : [];
    });

    return {
      text: replaceRanges(text, replacements),
      images: await mapConcurrently(reads, CONCURRENCY, (read) => read()),
    };
  };
};
