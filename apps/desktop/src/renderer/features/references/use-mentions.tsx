import { BubbleChatIcon } from "@hugeicons-pro/core-stroke-rounded";
import {
  type Entry,
  type EntryRef,
  type LinkBase,
  type ReferenceMatch,
  referenceUrl,
  relativeUrlOf,
} from "@starlight/client";
import {
  type ActiveTrigger,
  insertLink,
  mentionChips,
  type TriggerSource,
  type TriggerStore,
  useTrigger,
} from "@starlight/markdown/editor";
import { Icon } from "@starlight/ui";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { disambiguate, type Placed } from "#renderer/features/files/disambiguate.ts";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { hiddenFiles } from "#renderer/features/settings/files.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useStore } from "#renderer/lib/store.ts";
import { referenceLinks } from "./reference-link.tsx";
import { LinkPortals } from "#renderer/features/editor/link-portals.tsx";
import { type Resolution, TriggerMenu, type TriggerOption } from "#renderer/features/editor/trigger-menu.tsx";

const GROUPS = ["Folders", "Files", "Chats"] as const;

interface MentionChoice extends TriggerOption {
  readonly group: (typeof GROUPS)[number];
  readonly url: string;
}

interface MentionScope {
  readonly projectId: string | null;
  readonly relativeTo: LinkBase | null;
}

interface Place extends Placed, Pick<Entry, "kind"> {
  readonly ref: EntryRef;
  readonly token: string | null;
  readonly relativePath: string | null;
}

const placesOf = (match: ReferenceMatch): ReadonlyArray<Place> => {
  switch (match._tag) {
    case "Entry": {
      const { entry, folders, token, relativePath } = match;
      return [{ ref: entry.ref, name: entry.name, kind: entry.kind, folders, token, relativePath }];
    }
    case "Mount": {
      const { mount, projectName, relativePath } = match;
      return [
        {
          ref: mount.root,
          name: mount.name,
          kind: "directory",
          folders: [projectName],
          token: null,
          relativePath,
        },
      ];
    }
    case "Chat":
      return [];
  }
};

const placeChoice = (place: Place, detail: string | undefined): MentionChoice => {
  const { ref, name, kind, token, relativePath } = place;
  const url = relativePath === null ? referenceUrl({ _tag: "Entry", ref }) : relativeUrlOf(relativePath);
  return {
    key: url,
    url,
    group: kind === "directory" ? "Folders" : "Files",
    leading: <EntryIcon kind={itemKindOf(place)} token={token} />,
    label: name,
    detail,
  };
};

const chatChoice = ({ id, title }: Extract<ReferenceMatch, { readonly _tag: "Chat" }>): MentionChoice => {
  const url = referenceUrl({ _tag: "Chat", id });
  return { key: url, url, group: "Chats", leading: <Icon icon={BubbleChatIcon} />, label: title };
};

const groupRank = (choice: MentionChoice) => GROUPS.indexOf(choice.group);

const choicesOf = (matches: ReadonlyArray<ReferenceMatch>) => {
  const places = matches.flatMap(placesOf);
  const detailOf = disambiguate(places, (place) => place);
  const named = Map.groupBy(places, ({ name }) => name);
  const collides = ({ name }: Place) => (named.get(name)?.length ?? 0) > 1;
  return [
    ...places.map((place) => placeChoice(place, collides(place) ? detailOf(place) : undefined)),
    ...matches.flatMap((match) => (match._tag === "Chat" ? [chatChoice(match)] : [])),
  ].toSorted((a, b) => groupRank(a) - groupRank(b));
};

const useMentionChoices = (query: string, scope: MentionScope): Resolution<MentionChoice> => {
  const { queries } = useStarlight();
  const includeHidden = useStore(hiddenFiles) === "show";
  const matches = useQuery({
    ...queries.referenceSearch(query, scope.projectId, includeHidden, scope.relativeTo),
    placeholderData: keepPreviousData,
  });
  return {
    choices: choicesOf(matches.data ?? []),
    settled: !matches.isPending && !matches.isPlaceholderData,
  };
};

interface OpenMentionMenuProps {
  readonly active: ActiveTrigger<MentionChoice>;
  readonly scope: MentionScope;
}

const OpenMentionMenu = ({ active, scope }: OpenMentionMenuProps) => (
  <TriggerMenu active={active} resolution={useMentionChoices(active.query.trim(), scope)} />
);

interface MentionMenuProps {
  readonly store: TriggerStore<MentionChoice>;
  readonly scope: MentionScope;
}

const MentionMenu = ({ store, scope }: MentionMenuProps) => {
  const active = useSyncExternalStore(store.subscribe, store.get);
  return active && <OpenMentionMenu active={active} scope={scope} />;
};

export const useMentions = (scope: MentionScope) => {
  const queryClient = useQueryClient();
  const { queries } = useStarlight();
  const [source] = useState<TriggerSource<MentionChoice>>(() => ({
    character: "@",
    apply: ({ label, url }, state, from, to) => insertLink(state, from, to, label, url),
    warm: () =>
      void queryClient.prefetchQuery(
        queries.referenceSearch("", scope.projectId, hiddenFiles.get() === "show", scope.relativeTo),
      ),
  }));
  const trigger = useTrigger(source);
  const links = referenceLinks(scope.relativeTo?._tag === "Project" ? scope.relativeTo.id : null);
  const [chips] = useState(() => mentionChips(links.recognizes));
  const [extension] = useState(() => [trigger.extension, chips.extension]);
  return {
    extension,
    element: (
      <>
        <MentionMenu store={trigger.store} scope={scope} />
        <LinkPortals hosts={chips.hosts} render={links.render} />
      </>
    ),
  };
};
