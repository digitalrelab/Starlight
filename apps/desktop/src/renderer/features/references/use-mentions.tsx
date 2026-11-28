import { BubbleChatIcon } from "@hugeicons-pro/core-stroke-rounded";
import {
  type EntryReferenceMatch,
  type LinkBase,
  type ReferenceMatch,
  referenceUrl,
  relativeUrlOf,
} from "@starlight/client";
import type { RenderLink } from "@starlight/markdown";
import {
  type ActiveTrigger,
  insertLink,
  type MentionHosts,
  mentionChips,
  type TriggerSource,
  type TriggerStore,
  useTrigger,
} from "@starlight/markdown/editor";
import { Icon } from "@starlight/ui";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { disambiguate } from "#renderer/features/files/disambiguate.ts";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { hiddenFiles } from "#renderer/features/settings/files.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useStore } from "#renderer/lib/store.ts";
import { referenceLinks } from "./reference-link.tsx";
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

const urlOf = ({ ref, relativePath }: EntryReferenceMatch) =>
  relativePath === null ? referenceUrl({ _tag: "Entry", ref }) : relativeUrlOf(relativePath);

const entryChoice = (match: EntryReferenceMatch, detail: string | undefined): MentionChoice => {
  const url = urlOf(match);
  const { name, kind, token } = match.location;
  return {
    key: url,
    url,
    group: kind === "directory" ? "Folders" : "Files",
    leading: <EntryIcon kind={itemKindOf(match.location)} token={token} />,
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
  const entries = matches.filter((match): match is EntryReferenceMatch => match._tag === "Entry");
  const detailOf = disambiguate(entries);
  const named = Map.groupBy(entries, ({ location }) => location.name);
  const collides = (match: EntryReferenceMatch) => (named.get(match.location.name)?.length ?? 0) > 1;
  return [
    ...entries.map((match) => entryChoice(match, collides(match) ? detailOf(match) : undefined)),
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

interface MentionPortalsProps {
  readonly hosts: MentionHosts;
  readonly render: RenderLink;
}

const MentionPortals = ({ hosts, render }: MentionPortalsProps) =>
  useSyncExternalStore(hosts.subscribe, hosts.get).map(({ key, element, url, label }) =>
    createPortal(render({ url, label }), element, key),
  );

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
        <MentionPortals hosts={chips.hosts} render={links.render} />
      </>
    ),
  };
};
