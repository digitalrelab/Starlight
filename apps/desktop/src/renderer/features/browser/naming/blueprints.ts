import { FolderIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { CreatableKind, Entry } from "@starlight/client";
import type { IconProps } from "@starlight/ui";
import { MarkdownIcon } from "#renderer/features/files/markdown-icon.ts";
import { loadDocumentEditor } from "#renderer/features/viewer/editors.ts";

const STEM = "Untitled";

export interface Blueprint {
  readonly key: string;
  readonly label: string;
  readonly icon: IconProps["icon"];
  readonly kind: CreatableKind;
  readonly extension: string;
  readonly instant?: boolean;
  readonly prepare?: () => unknown;
}

export const FOLDER: Blueprint = {
  key: "folder",
  label: "Folder",
  icon: FolderIcon,
  kind: "directory",
  extension: "",
};

export const BLUEPRINTS: ReadonlyArray<Blueprint> = [
  FOLDER,
  {
    key: "markdown",
    label: "Markdown",
    icon: MarkdownIcon,
    kind: "file",
    extension: ".md",
    instant: true,
    prepare: loadDocumentEditor,
  },
];

export const prepareBlueprints = () => {
  for (const blueprint of BLUEPRINTS) blueprint.prepare?.();
};

export const nameFor = (blueprint: Blueprint, typed: string, entries: ReadonlyArray<Entry>) => {
  if (typed === "") return freeName(blueprint, entries);
  return typed.toLowerCase().endsWith(blueprint.extension) ? typed : `${typed}${blueprint.extension}`;
};

const freeName = ({ extension }: Blueprint, entries: ReadonlyArray<Entry>) => {
  const taken = new Set(entries.map(({ name }) => name.toLowerCase()));
  for (let n = 1; ; n++) {
    const name = `${n === 1 ? STEM : `${STEM} ${n}`}${extension}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
};
