import { BubbleChatIcon } from "@hugeicons-pro/core-stroke-rounded";
import {
  type Entry,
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
import { disambiguate } from "#renderer/features/files/disambiguate.ts";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { hiddenFiles } from "#renderer/features/files/hidden-files.ts";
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

interface Mentionable {
  readonly entry: Pick<Entry, "ref" | "name" | "kind">;
  readonly folders: ReadonlyArray<string>;
  readonly token: string | null;
  readonly relativePath: string | null;
}

const mentionablesOf = (match: ReferenceMatch): ReadonlyArray<Mentionable> => {
  switch (match._tag) {
    case "Entry":
      return [match];
    case "Mount": {
      const { mount, projectName, relativePath } = match;
      const entry = { ref: mount.root, name: mount.name, kind: "directory" as const };
      return [{ entry, folders: [projectName], token: null, relativePath }];
    }
    case "Chat":
      return [];
  }
};

const entryChoice = (
  { entry, token, relativePath }: Mentionable,
  detail: string | undefined,
): MentionChoice => {
  const { ref, name, kind } = entry;
  const url = relativePath === null ? referenceUrl({ _tag: "Entry", ref }) : relativeUrlOf(relativePath);
  return {
    key: url,
    url,
    group: kind === "directory" ? "Folders" : "Files",
    leading: <EntryIcon kind={itemKindOf(entry)} token={token} />,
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
  const mentionables = matches.flatMap(mentionablesOf);
  const detailOf = disambiguate(mentionables);
  const named = Map.groupBy(mentionables, ({ entry }) => entry.name);
  const collides = ({ entry }: Mentionable) => (named.get(entry.name)?.length ?? 0) > 1;
  return [
    ...mentionables.map((mentionable) =>
      entryChoice(mentionable, collides(mentionable) ? detailOf(mentionable) : undefined),
    ),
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
