import { FolderAddIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type EntryRef, entryKey, isValidEntryName, mountNameOf, type Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { Command, type CommandItem, Icon } from "@starlight/ui";
import { useMutation, useQueries } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { disambiguate } from "./disambiguate.ts";
import { hiddenFiles } from "./hidden-files.ts";
import { KindIcon } from "./kind-icon.tsx";
import { matchesText } from "./matches-text.ts";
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
  const name = entry.name.toLowerCase();
  const term = text.toLowerCase();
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
  readonly onClose: () => void;
}

const FolderSearch = ({ project, label, defaultName, picked, onPick, onCreate, onClose }: SearchProps) => {
  const { queries } = useStarlight();
  const [typed, setTyped] = useState("");
  const text = typed.trim();
  const includeHidden = useStore(hiddenFiles) === "show";
  const listings = useQueries({
    queries: project.mounts.map(({ root }) => ({ ...queries.entries(project.id, root), staleTime: 0 })),
  });
  const search = useFolderSearch({
    projectId: project.id,
    within: project.mounts.map(({ root }) => root),
    text,
    includeHidden,
    enabled: text !== "",
  });
  const settled = !search.isPending && !search.isPlaceholderData;

  const mounts = project.mounts.map((mount, index) => ({
    root: mount.root,
    name: mountNameOf(project, mount),
    entries: listings[index]?.data?.entries,
  }));
  const current = picked && !picked.missing ? picked : null;
  const known: ReadonlyArray<Candidate> = [
    ...(current ? [current] : []),
    ...mounts.map(({ root, name }) => ({ entry: { ref: root, name }, folders: [] })),
    ...mounts.flatMap(({ name, entries = [] }) =>
      entries
        .filter(({ kind, hidden }) => kind === "directory" && (includeHidden || !hidden))
        .map((entry) => ({ entry, folders: [name] })),
    ),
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
  const creations =
    settled && isValidEntryName(text)
      ? mounts
          .filter(({ entries }) => entries?.every(({ name }) => name.toLowerCase() !== text.toLowerCase()))
          .map(({ root, name }): CommandItem => ({
            key: `new:${entryKey(root)}`,
            label: `New folder “${text}”`,
            detail: `In ${name}`,
            leading: <Icon icon={FolderAddIcon} />,
            run: () => onCreate(root, text),
          }))
      : [];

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
          { label: "New", items: creations },
        ];

  return (
    <Command.Root
      placeholder={label}
      query={typed}
      onQueryChange={setTyped}
      groups={groups.filter((group) => group.items.length > 0)}
      onActivate={(item) => {
        onClose();
        item.run();
      }}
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
        onClose={() => onOpenChange(false)}
      />
    </Command.Dialog>
  );
};
