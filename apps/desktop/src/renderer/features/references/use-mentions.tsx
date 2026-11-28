import { BubbleChatIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type ReferenceMatch, referenceUrl } from "@starlight/client";
import {
  type ActiveTrigger,
  insertLink,
  mentionChips,
  type TriggerSource,
  type TriggerStore,
  useTrigger,
} from "@starlight/markdown/editor";
import { Icon } from "@starlight/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { hiddenFiles } from "#renderer/features/settings/files.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { referenceLinks } from "./reference-link.tsx";
import { entryChoices, isEntryMatch, type ReferenceScope, useReferenceSearch } from "./reference-search.tsx";
import { LinkPortals } from "#renderer/features/editor/link-portals.tsx";
import { type Resolution, TriggerMenu, type TriggerOption } from "#renderer/features/editor/trigger-menu.tsx";

const GROUPS = ["Folders", "Files", "Chats"] as const;

interface MentionChoice extends TriggerOption {
  readonly group: (typeof GROUPS)[number];
  readonly url: string;
}

const chatChoice = ({ id, title }: Extract<ReferenceMatch, { readonly _tag: "Chat" }>): MentionChoice => {
  const url = referenceUrl({ _tag: "Chat", id });
  return { key: url, url, group: "Chats", leading: <Icon icon={BubbleChatIcon} />, label: title };
};

const groupRank = (choice: MentionChoice) => GROUPS.indexOf(choice.group);

const choicesOf = (matches: ReadonlyArray<ReferenceMatch>): ReadonlyArray<MentionChoice> =>
  [
    ...entryChoices(matches.filter(isEntryMatch)),
    ...matches.flatMap((match) => (match._tag === "Chat" ? [chatChoice(match)] : [])),
  ].toSorted((a, b) => groupRank(a) - groupRank(b));

const useMentionChoices = (query: string, scope: ReferenceScope): Resolution<MentionChoice> => {
  const { matches, settled } = useReferenceSearch(query, scope);
  return { choices: choicesOf(matches), settled };
};

interface OpenMentionMenuProps {
  readonly active: ActiveTrigger<MentionChoice>;
  readonly scope: ReferenceScope;
}

const OpenMentionMenu = ({ active, scope }: OpenMentionMenuProps) => (
  <TriggerMenu active={active} resolution={useMentionChoices(active.query.trim(), scope)} />
);

interface MentionMenuProps {
  readonly store: TriggerStore<MentionChoice>;
  readonly scope: ReferenceScope;
}

const MentionMenu = ({ store, scope }: MentionMenuProps) => {
  const active = useSyncExternalStore(store.subscribe, store.get);
  return active && <OpenMentionMenu active={active} scope={scope} />;
};

export const useMentions = (scope: ReferenceScope) => {
  const queryClient = useQueryClient();
  const { queries } = useStarlight();
  const [source] = useState<TriggerSource<MentionChoice>>(() => ({
    opener: "@",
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
