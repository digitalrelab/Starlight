import {
  type ChatMessage,
  type Draft,
  type EntryTarget,
  entryTargetOf,
  type FileId,
  type FileSource,
  type LinkedEntry,
} from "@starlight/client";
import { embedsIn } from "@starlight/markdown";
import { useQueries } from "@tanstack/react-query";
import { type ChatItem, chatItemKey } from "#renderer/features/navigation/chat-links.ts";
import { isPicture, mediaPresentationOf } from "#renderer/features/viewer/presentation.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export interface LinkedPicture extends LinkedEntry {
  readonly source: FileSource;
}

export const isLinkedPicture = (linked: LinkedEntry | null | undefined): linked is LinkedPicture =>
  linked != null && linked.source !== null && isPicture(mediaPresentationOf(linked.entry.name));

type Found =
  | { readonly _tag: "Image"; readonly image: FileId }
  | { readonly _tag: "Embed"; readonly url: string; readonly target: EntryTarget };

const uniqueBy = <A>(items: ReadonlyArray<A>, keyOf: (item: A) => string) => [
  ...new Map(items.map((item) => [keyOf(item), item])).values(),
];

const picturesIn = ({ parts }: Pick<ChatMessage, "parts">) =>
  parts.flatMap((part): ReadonlyArray<Found> => {
    switch (part._tag) {
      case "Image":
        return part.state._tag === "Ready" ? [{ _tag: "Image", image: part.state.file }] : [];
      case "Text":
        return embedsIn(part.text).flatMap((url) => {
          const target = entryTargetOf(url);
          return target ? [{ _tag: "Embed", url, target }] : [];
        });
      default:
        return [];
    }
  });

export interface ChatPicture {
  readonly item: ChatItem;
  readonly linked: LinkedPicture | null;
}

export const useChatPictures = (
  projectId: string | null,
  messages: ReadonlyArray<ChatMessage>,
  draft: Draft | null,
): ReadonlyArray<ChatPicture> => {
  const { queries } = useStarlight();
  const replies = messages.filter(({ role }) => role === "assistant");
  const found = uniqueBy([...replies, ...(draft ? [draft] : [])].flatMap(picturesIn), (picture) =>
    picture._tag === "Image" ? picture.image : picture.url,
  );
  const targets =
    projectId === null ? [] : found.flatMap((picture) => (picture._tag === "Embed" ? [picture.target] : []));
  const linked = useQueries({
    queries: targets.map((target) => queries.linkedEntry({ _tag: "Project", id: projectId ?? "" }, target)),
    combine: (results) => results.map(({ data }) => data),
  });
  const byTarget = new Map(targets.map((target, index) => [target, linked[index]]));
  const pictures = found.flatMap((picture): ReadonlyArray<ChatPicture> => {
    if (picture._tag === "Image") return [{ item: picture, linked: null }];
    const entry = byTarget.get(picture.target);
    return isLinkedPicture(entry) ? [{ item: { _tag: "File", ref: entry.entry.ref }, linked: entry }] : [];
  });
  return uniqueBy(pictures, ({ item }) => chatItemKey(item));
};
