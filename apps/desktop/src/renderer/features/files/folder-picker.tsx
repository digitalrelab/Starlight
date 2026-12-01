import { FolderAddIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type EntryRef, entryKey, foldText, isValidEntryName, type Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { Command, type CommandItem, Icon } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { matchesText } from "#renderer/lib/matches-text.ts";
import { disambiguate } from "./disambiguate.ts";
import { hiddenFiles } from "./hidden-files.ts";
import { KindIcon } from "./kind-icon.tsx";
import { useFolderSearch } from "./use-folder-search.ts";

const MAX_FOLDERS = 100;

const FOLDER_ICON = <KindIcon kind="folder" />;

interface Candidate {
  readonly entry: { readonly ref: EntryRef; readonly name: string };
  readonly folders: ReadonlyArray<string>;
}

export interface PickedFolder extends Candidate {
  readonly missing: boolean;
}

const distinct = (candidates: ReadonlyArray<Candidate>) => [
  ...new Map(candidates.map((candidate) => [entryKey(candidate.entry.ref), candidate])).values(),
];

const distanceFrom = (text: string, { entry }: Candidate) => {
  const name = foldText(entry.name);
  const term = foldText(text);
  if (name === term) return 0;
  return name.startsWith(term) ? 1 : 2;
};

interface SearchProps {
  readonly project: Project;
  readonly label: string;
  readonly defaultName: string;
  readonly picked: PickedFolder | null;
  readonly onPick: (folder: EntryRef | null) => void;
  readonly onCreate: (directory: EntryRef, name: string) => void;
}

const FolderSearch = ({ project, label, defaultName, picked, onPick, onCreate }: SearchProps) => {
  const { queries } = useStarlight();
  const [typed, setTyped] = useState("");
  const text = typed.trim();
  const includeHidden = useStore(hiddenFiles) === "show";
  const root = project.folder.ref;
  const { data: listing } = useQuery({ ...queries.entries(project.id, root), staleTime: 0 });
  const search = useFolderSearch({
    projectId: project.id,
    within: [root],
    text,
    includeHidden,
    enabled: text !== "",
  });
  const settled = !search.isPending && !search.isPlaceholderData;

  const current = picked && !picked.missing ? picked : null;
  const known: ReadonlyArray<Candidate> = [
    ...(current ? [current] : []),
    { entry: { ref: root, name: project.name }, folders: [] },
    ...(listing?.entries ?? [])
      .filter(({ kind, hidden }) => kind === "directory" && (includeHidden || !hidden))
      .map((entry) => ({ entry, folders: [project.name] })),
  ];
  const isNamed = ({ entry }: Candidate) => matchesText(entry.name, text);
  const found = (search.data ?? []).filter((match) => settled || isNamed(match));
  const matching =
    text === ""
      ? distinct(known)
      : distinct([...known.filter(isNamed), ...found]).toSorted(
          (a, b) => distanceFrom(text, a) - distanceFrom(text, b),
        );
  const candidates = matching.slice(0, MAX_FOLDERS);

  const placeOf = disambiguate(candidates);
  const itemOf = (candidate: Candidate): CommandItem => {
    const { ref, name } = candidate.entry;
    return {
      key: entryKey(ref),
      label: name,
      detail: placeOf(candidate),
      leading: FOLDER_ICON,
      selected: current !== null && entryKey(current.entry.ref) === entryKey(ref),
      run: () => onPick(ref),
    };
  };
  const items = candidates.map(itemOf);
  const defaultItem: CommandItem = {
    key: "default",
    label: `Use default (${defaultName})`,
    leading: FOLDER_ICON,
    selected: picked === null,
    run: () => onPick(null),
  };
  const isNew = listing?.entries.every(({ name }) => name.toLowerCase() !== text.toLowerCase());
  const creation: CommandItem = {
    key: "new",
    label: `New folder “${text}”`,
    detail: `In ${project.name}`,
    leading: <Icon icon={FolderAddIcon} />,
    run: () => onCreate(root, text),
  };

  const groups =
    text === ""
      ? [
          { label: "Current", items: items.filter(({ selected }) => selected) },
          { label: "Default", items: [defaultItem] },
          { label: "Folders", items: items.filter(({ selected }) => !selected) },
        ]
      : [
          { label: "Folders", items },
          { label: "Default", items: settled && matchesText(defaultItem.label, text) ? [defaultItem] : [] },
          { label: "New", items: settled && isNew && isValidEntryName(text) ? [creation] : [] },
        ];

  return (
    <Command.Root
      placeholder={label}
      query={typed}
      onQueryChange={setTyped}
      groups={groups.filter((group) => group.items.length > 0)}
    />
  );
};

interface Props extends Pick<SearchProps, "project" | "label" | "defaultName" | "picked" | "onPick"> {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

export const FolderPicker = ({ open, onOpenChange, ...props }: Props) => {
  const { project, label, onPick } = props;
  const { mutations } = useStarlight();
  const create = useMutation({
    ...mutations.nameEntry(),
    onSuccess: (folder) => onPick(folder),
    meta: { failure: "Couldn’t create the folder" },
  });
  return (
    <Command.Dialog label={label} open={open} onOpenChange={onOpenChange}>
      <FolderSearch
        {...props}
        onCreate={(directory, name) =>
          create.mutate({ projectId: project.id, directory, name, kind: "directory" })
        }
      />
    </Command.Dialog>
  );
};
