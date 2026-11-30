import { BubbleChatIcon } from "@hugeicons-pro/core-stroke-rounded";
import { groupMentions, type ReferenceMatch, referenceUrl } from "@starlight/client";
import {
  type ActiveTrigger,
  createMentionCard,
  insertLink,
  mentionChips,
  type TriggerSource,
  useTrigger,
} from "@starlight/markdown/editor";
import { Icon } from "@starlight/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { hiddenFiles } from "#renderer/features/files/hidden-files.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { MentionCard } from "./mention-card.tsx";
import { MentionGroup } from "./mention-group.tsx";
import { referenceLinks } from "./reference-link.tsx";
import {
  entryCandidates,
  entryChoices,
  type ReferenceScope,
  useReferenceSearch,
} from "./reference-search.tsx";
import { HostPortals } from "#renderer/features/editor/host-portals.tsx";
import {
  OpenTrigger,
  type Resolution,
  TriggerMenu,
  type TriggerOption,
} from "#renderer/features/editor/trigger-menu.tsx";

const GROUPS = ["Folders", "Files", "Chats"];
const NONE: ReadonlyArray<MentionChoice> = [];

export interface MentionChoice extends TriggerOption {
  readonly url: string;
}

const chatChoice = ({ id, title }: Extract<ReferenceMatch, { readonly _tag: "Chat" }>): MentionChoice => {
  const url = referenceUrl({ _tag: "Chat", id });
  return { key: url, url, group: "Chats", leading: <Icon icon={BubbleChatIcon} />, label: title };
};

const groupRank = (choice: MentionChoice) => GROUPS.indexOf(choice.group);

const choicesOf = (matches: ReadonlyArray<ReferenceMatch>): ReadonlyArray<MentionChoice> =>
  [
    ...entryChoices(entryCandidates(matches)),
    ...matches.flatMap((match) => (match._tag === "Chat" ? [chatChoice(match)] : [])),
  ].toSorted((a, b) => groupRank(a) - groupRank(b));

const useMentionChoices = (
  query: string,
  scope: ReferenceScope,
  pinned: ReadonlyArray<MentionChoice>,
): Resolution<MentionChoice> => {
  const { matches, settled } = useReferenceSearch(query, scope);
  const sought = query.toLowerCase();
  const found = pinned.filter(({ label }) => label.toLowerCase().includes(sought));
  return { choices: [...found, ...choicesOf(matches)], settled };
};

interface MentionMenuProps {
  readonly active: ActiveTrigger<MentionChoice>;
  readonly scope: ReferenceScope;
  readonly pinned: ReadonlyArray<MentionChoice>;
}

const MentionMenu = ({ active, scope, pinned }: MentionMenuProps) => (
  <TriggerMenu active={active} resolution={useMentionChoices(active.query.trim(), scope, pinned)} />
);

interface MentionOptions {
  readonly linkedProjectId?: string | null;
  readonly pinned?: ReadonlyArray<MentionChoice> | undefined;
  readonly grouped?: boolean;
  readonly onOpen?: (url: string) => void;
}

export const useMentions = (
  scope: ReferenceScope,
  { linkedProjectId = null, pinned = NONE, grouped = false, onOpen }: MentionOptions = {},
) => {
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
  const links = referenceLinks(linkedProjectId);
  const [card] = useState(() => (onOpen ? createMentionCard() : undefined));
  const [chips] = useState(() =>
    mentionChips(links.recognizes, { groupLinks: grouped ? groupMentions : undefined, card }),
  );
  const [extension] = useState(() => [trigger.extension, chips.extension]);
  return {
    extension,
    element: (
      <>
        <OpenTrigger store={trigger.store}>
          {(active) => <MentionMenu active={active} scope={scope} pinned={pinned} />}
        </OpenTrigger>
        <HostPortals hosts={chips.hosts} render={links.render} />
        <HostPortals
          hosts={chips.groups}
          render={(group) => (
            <MentionGroup links={group.links} renderLink={links.render} onRemove={group.remove} />
          )}
        />
        {card && onOpen ? <MentionCard store={card.store} onOpen={onOpen} /> : null}
      </>
    ),
  };
};
