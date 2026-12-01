import {
  BulletListIcon,
  ChecklistIcon,
  CodeIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  Icon,
  ImageIcon,
  LinkIcon,
  MinusIcon,
  NumberedListIcon,
  QuoteIcon,
  TableIcon,
} from "@starlight/icons";
import {
  INSERTIONS,
  type Insertion,
  type InsertionName,
  insert,
  insertionMatches,
  type TriggerSource,
  useTrigger,
} from "@starlight/markdown/editor";
import { OpenTrigger, TriggerMenu, type TriggerOption } from "./trigger-menu.tsx";

type Presentation = Pick<TriggerOption, "group" | "leading">;

const PRESENTATIONS: Record<InsertionName, Presentation> = {
  "Heading 1": { group: "Headings", leading: <Icon icon={Heading1Icon} /> },
  "Heading 2": { group: "Headings", leading: <Icon icon={Heading2Icon} /> },
  "Heading 3": { group: "Headings", leading: <Icon icon={Heading3Icon} /> },
  "Bulleted list": { group: "Lists", leading: <Icon icon={BulletListIcon} /> },
  "Numbered list": { group: "Lists", leading: <Icon icon={NumberedListIcon} /> },
  Checklist: { group: "Lists", leading: <Icon icon={ChecklistIcon} /> },
  Quote: { group: "Blocks", leading: <Icon icon={QuoteIcon} /> },
  "Code block": { group: "Blocks", leading: <Icon icon={CodeIcon} /> },
  Table: { group: "Blocks", leading: <Icon icon={TableIcon} /> },
  Divider: { group: "Blocks", leading: <Icon icon={MinusIcon} /> },
  Embed: { group: "Insert", leading: <Icon icon={ImageIcon} /> },
  Link: { group: "Insert", leading: <Icon icon={LinkIcon} /> },
};

interface SlashChoice extends TriggerOption {
  readonly insertion: Insertion;
}

const CHOICES: ReadonlyArray<SlashChoice> = INSERTIONS.map((insertion) => ({
  ...PRESENTATIONS[insertion.name],
  key: insertion.name,
  label: insertion.name,
  detail: insertion.hint,
  insertion,
}));

const SOURCE: TriggerSource<SlashChoice> = {
  opener: "/",
  apply: ({ insertion }, state, from, to) => insert(insertion, state, from, to),
};

export const useSlashCommands = () => {
  const { extension, store } = useTrigger(SOURCE);
  return {
    extension,
    element: (
      <OpenTrigger store={store}>
        {(active) => (
          <TriggerMenu
            active={active}
            resolution={{
              choices: CHOICES.filter(({ insertion }) => insertionMatches(insertion, active.query)),
              settled: true,
            }}
          />
        )}
      </OpenTrigger>
    ),
  };
};
