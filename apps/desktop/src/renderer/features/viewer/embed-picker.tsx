import { type Entry, type EntryRef, entryKey, relativeUrlOf } from "@starlight/client";
import {
  type ActiveTrigger,
  EMBED_OPENER,
  insertEmbed,
  type TriggerSource,
  useTrigger,
} from "@starlight/markdown/editor";
import { useStore } from "@starlight/store";
import { useQuery } from "@tanstack/react-query";
import {
  OpenTrigger,
  type Resolution,
  TriggerMenu,
  type TriggerOption,
} from "#renderer/features/editor/trigger-menu.tsx";
import { useDirectoryMedia } from "#renderer/features/files/directory-media.ts";
import {
  entryCandidates,
  entryChoices,
  entryOption,
  useReferenceSearch,
} from "#renderer/features/references/reference-search.tsx";
import { hiddenFiles } from "#renderer/features/files/hidden-files.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { matchesText } from "#renderer/lib/matches-text.ts";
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

const useNearbyFiles = ({ projectId, directory, file }: EmbedScope) => {
  const { queries } = useStarlight();
  const showHidden = useStore(hiddenFiles) === "show";
  const listing = useQuery(queries.entries(projectId, directory)).data;
  const newest = (listing?.entries ?? [])
    .filter(({ ref, kind, hidden }) => kind === "file" && (showHidden || !hidden) && ref.id !== file.id)
    .toSorted((a, b) => b.modifiedAt - a.modifiedAt);
  return [...newest.filter(isMedia), ...newest.filter((entry) => !isMedia(entry))];
};

const useNearbyChoices = (query: string, scope: EmbedScope) => {
  const files = useNearbyFiles(scope);
  const media = useDirectoryMedia(scope.projectId, scope.directory);
  return files
    .filter(({ name }) => matchesText(name, query))
    .slice(0, NEARBY_LIMIT)
    .map((entry): EmbedChoice => ({
      ...entryOption(relativeUrlOf(entry.name), entry, media?.get(entry.fileId)?.token ?? null),
      group: "In this folder",
    }));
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
    entryCandidates(matches).filter(
      ({ entry }) => entry.kind === "file" && entryKey(entry.ref) !== entryKey(file),
    ),
  );
  return { choices: [...nearby, ...found.filter(({ key }) => !listed.has(key))], settled };
};

interface EmbedMenuProps {
  readonly active: ActiveTrigger<EmbedChoice>;
  readonly scope: EmbedScope;
}

const EmbedMenu = ({ active, scope }: EmbedMenuProps) => (
  <TriggerMenu active={active} resolution={useEmbedChoices(active.query.trim(), scope)} />
);

export const useEmbedPicker = (scope: EmbedScope) => {
  const { extension, store } = useTrigger(SOURCE);
  return {
    extension,
    element: (
      <OpenTrigger store={store}>{(active) => <EmbedMenu active={active} scope={scope} />}</OpenTrigger>
    ),
  };
};
