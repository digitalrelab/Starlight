import { type Entry, type EntryRef, entryKey, relativeUrlOf } from "@starlight/client";
import {
  type ActiveTrigger,
  EMBED_OPENER,
  insertEmbed,
  type TriggerSource,
  type TriggerStore,
  useTrigger,
} from "@starlight/markdown/editor";
import { useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { type Resolution, TriggerMenu, type TriggerOption } from "#renderer/features/editor/trigger-menu.tsx";
import { useDirectoryMedia } from "#renderer/features/files/directory-media.ts";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import {
  entryChoices,
  isEntryMatch,
  useReferenceSearch,
} from "#renderer/features/references/reference-search.tsx";
import { hiddenFiles } from "#renderer/features/settings/files.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useStore } from "#renderer/lib/store.ts";
import { mediaPresentationOf } from "./presentation.ts";

const NEARBY_LIMIT = 12;

interface EmbedChoice extends TriggerOption {
  readonly url: string;
}

interface EmbedScope {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly file: EntryRef;
}

const SOURCE: TriggerSource<EmbedChoice> = {
  opener: EMBED_OPENER,
  apply: ({ url }, _state, from, to) => insertEmbed(from, to, url),
};

const isMedia = ({ name }: Entry) => mediaPresentationOf(name) !== undefined;

const mediaThenNewest = (a: Entry, b: Entry) =>
  Number(isMedia(b)) - Number(isMedia(a)) || b.modifiedAt - a.modifiedAt;

const useNearbyChoices = (query: string, { projectId, directory, file }: EmbedScope) => {
  const { queries } = useStarlight();
  const showHidden = useStore(hiddenFiles) === "show";
  const listing = useQuery(queries.entries(projectId, directory)).data;
  const media = useDirectoryMedia(projectId, directory);
  const typed = query.toLowerCase();
  return (listing?.entries ?? [])
    .filter(
      ({ ref, kind, name, hidden }) =>
        kind === "file" &&
        (showHidden || !hidden) &&
        entryKey(ref) !== entryKey(file) &&
        name.toLowerCase().includes(typed),
    )
    .toSorted(mediaThenNewest)
    .slice(0, NEARBY_LIMIT)
    .map((entry): EmbedChoice => {
      const url = relativeUrlOf(entry.name);
      return {
        key: url,
        url,
        group: "In this folder",
        leading: <EntryIcon kind={itemKindOf(entry)} token={media?.get(entry.fileId)?.token ?? null} />,
        label: entry.name,
      };
    });
};

const useEmbedChoices = (query: string, scope: EmbedScope): Resolution<EmbedChoice> => {
  const { projectId, file } = scope;
  const nearby = useNearbyChoices(query, scope);
  const { matches, settled } = useReferenceSearch(query, {
    projectId,
    relativeTo: { _tag: "File", ref: file },
  });
  const listed = new Set(nearby.map(({ key }) => key));
  const found = entryChoices(
    matches
      .filter(isEntryMatch)
      .filter(({ ref, location }) => location.kind === "file" && entryKey(ref) !== entryKey(file)),
  );
  return { choices: [...nearby, ...found.filter(({ key }) => !listed.has(key))], settled };
};

interface OpenEmbedMenuProps {
  readonly active: ActiveTrigger<EmbedChoice>;
  readonly scope: EmbedScope;
}

const OpenEmbedMenu = ({ active, scope }: OpenEmbedMenuProps) => (
  <TriggerMenu active={active} resolution={useEmbedChoices(active.query.trim(), scope)} />
);

interface EmbedMenuProps {
  readonly store: TriggerStore<EmbedChoice>;
  readonly scope: EmbedScope;
}

const EmbedMenu = ({ store, scope }: EmbedMenuProps) => {
  const active = useSyncExternalStore(store.subscribe, store.get);
  return active && <OpenEmbedMenu active={active} scope={scope} />;
};

export const useEmbedPicker = (scope: EmbedScope) => {
  const { extension, store } = useTrigger(SOURCE);
  return { extension, element: <EmbedMenu store={store} scope={scope} /> };
};
