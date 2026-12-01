import {
  ChatNotFound,
  entryReference,
  entryTargetOf,
  isChatImageType,
  type LinkedEntry,
  mediaTypeOf,
  projectBase,
  referenceUrl,
  sentImageReference,
} from "@starlight/client";
import { type FoundLink, linksIn, replaceRanges } from "@starlight/markdown";
import { fetchBlob } from "#renderer/features/files/fetch-file.ts";
import type { MessageLocation } from "#renderer/features/messages/copied-message.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { isWithinImageLimit } from "#renderer/lib/image-limit.ts";
import { mapConcurrently } from "#renderer/lib/map-concurrently.ts";
import { useChatImageLoads } from "./chat-image.ts";
import { referencedTextOf } from "./message-content.ts";

const CONCURRENCY = 3;

const imageSourceOf = ({ entry, source }: LinkedEntry) =>
  isChatImageType(mediaTypeOf(entry.name)) && isWithinImageLimit(entry) ? source : null;

const relinked = ({ label, isImage }: FoundLink, { entry }: LinkedEntry) =>
  `${isImage ? "!" : ""}[${label}](${referenceUrl(entryReference(entry.ref))})`;

export const useReadMessage = (projectId: string | null) => {
  const { queries, queryClient } = useStarlight();
  const loadsOf = useChatImageLoads();

  const findChat = (chatId: string) =>
    queryClient.fetchQuery(queries.chat(chatId)).catch((error: unknown) => {
      if (error instanceof ChatNotFound) return null;
      throw error;
    });

  return async ({ chatId, messageId }: MessageLocation) => {
    const detail = await findChat(chatId);
    const message = detail?.messages.find(({ id }) => id === messageId);
    if (!detail || !message) return null;
    const { chat } = detail;
    const base = projectBase(chat.workingProjectId ?? chat.projectId);
    const text = referencedTextOf(message);
    const links = linksIn(text).flatMap((link) => {
      const target = entryTargetOf(link.url);
      const attaches = link.isImage && message.role === "assistant";
      const relinks = target?._tag === "Path" && chat.projectId !== projectId;
      return target && (attaches || relinks) ? [{ link, target, attaches, relinks }] : [];
    });
    const located = await mapConcurrently(links, CONCURRENCY, async ({ target, attaches, ...rest }) => {
      const linked = await queryClient.fetchQuery(queries.linkedEntry(base, target));
      return { ...rest, linked, source: linked && attaches ? imageSourceOf(linked) : null };
    });

    const imageLoads = loadsOf(chatId, message.parts);
    const sources = [...new Set(located.flatMap(({ source }) => source ?? []))];
    const replacements = located.flatMap(({ link, relinks, linked, source }) => {
      if (source) return [{ ...link, text: sentImageReference(imageLoads.length + sources.indexOf(source)) }];
      return linked && relinks ? [{ ...link, text: relinked(link, linked) }] : [];
    });
    return {
      text: replaceRanges(text, replacements),
      imageLoads: [...imageLoads, ...sources.map((source) => () => fetchBlob(source))],
    };
  };
};
