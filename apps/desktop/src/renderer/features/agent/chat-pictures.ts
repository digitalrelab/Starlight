import {
  type ChatMessage,
  type Draft,
  entryKey,
  type EntryTarget,
  entryTargetOf,
  type FileSource,
  type LinkedEntry,
  projectBase,
} from "@starlight/client";
import { embedsIn } from "@starlight/markdown";
import { useQueries } from "@tanstack/react-query";
import type { ChatImageItem, FileItem } from "#renderer/features/navigation/opened-item.ts";
import { isPicture, mediaPresentationOf } from "#renderer/features/viewer/presentation.ts";
import { useStarlight } from "#renderer/lib/context.ts";

interface LinkedPicture extends LinkedEntry {
  readonly source: FileSource;
}

const isLinkedPicture = (linked: LinkedEntry | null | undefined): linked is LinkedPicture =>
  linked != null && linked.source !== null && isPicture(mediaPresentationOf(linked.entry.name));

type Found = ChatImageItem | { readonly _tag: "Embed"; readonly url: string; readonly target: EntryTarget };

export type ChatFileItem = FileItem | ChatImageItem;

export const chatItemKey = (item: ChatFileItem) => (item._tag === "File" ? entryKey(item.ref) : item.image);

const uniqueBy = <A>(items: ReadonlyArray<A>, keyOf: (item: A) => string) => [
  ...new Map(items.map((item) => [keyOf(item), item])).values(),
];

type PictureMessage = Pick<ChatMessage, "role" | "parts">;

const findPictures = ({ role, parts }: PictureMessage) =>
  parts.flatMap((part): ReadonlyArray<Found> => {
    switch (part._tag) {
      case "Image":
        return part.state._tag === "Ready" ? [{ _tag: "Image", image: part.state.file }] : [];
      case "GenerationEnded":
        return part.kind === "image" && part.result._tag === "Ready"
          ? [{ _tag: "Image", image: part.result.file }]
          : [];
      case "Text":
        if (role === "user") return [];
        return embedsIn(part.text).flatMap((url) => {
          const target = entryTargetOf(url);
          return target ? [{ _tag: "Embed", url, target }] : [];
        });
      default:
        return [];
    }
  });

const foundIn = new WeakMap<ChatMessage["parts"], ReadonlyArray<Found>>();

const picturesIn = (message: PictureMessage) => {
  const found = foundIn.get(message.parts) ?? findPictures(message);
  foundIn.set(message.parts, found);
  return found;
};

export interface ChatPicture {
  readonly item: ChatFileItem;
  readonly linked: LinkedPicture | null;
}

export const useChatPictures = (
  projectId: string,
  messages: ReadonlyArray<ChatMessage>,
  draft: Draft | null,
): ReadonlyArray<ChatPicture> => {
  const { queries } = useStarlight();
  const reply: ReadonlyArray<PictureMessage> = draft ? [{ role: "assistant", parts: draft.parts }] : [];
  const found = uniqueBy([...messages, ...reply].flatMap(picturesIn), (picture) =>
    picture._tag === "Image" ? picture.image : picture.url,
  );
  const base = projectBase(projectId);
  const targets = found.flatMap((picture) => (picture._tag === "Embed" ? [picture.target] : []));
  const linked = useQueries({
    queries: targets.map((target) => queries.linkedEntry(base, target)),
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
