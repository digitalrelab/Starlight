import { FolderIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { Entry } from "@starlight/client";
import type { IconProps } from "@starlight/ui";
import { MarkdownIcon } from "#renderer/features/files/markdown-icon.ts";
import { loadDocumentEditor } from "#renderer/features/viewer/editors.ts";

export const UNTITLED = "Untitled";

export type Blueprint = {
  readonly key: string;
  readonly label: string;
  readonly icon: IconProps["icon"];
  readonly extension: string;
  readonly prepare?: () => unknown;
} & (
  | { readonly kind: "directory"; readonly instant?: never }
  | { readonly kind: "file"; readonly instant?: boolean }
);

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

export const withExtension = ({ extension }: Blueprint, name: string) =>
  name.toLowerCase().endsWith(extension) ? name : `${name}${extension}`;

export const untitledName = ({ extension }: Blueprint, entries: ReadonlyArray<Entry>) => {
  const taken = new Set(entries.map(({ name }) => name.toLowerCase()));
  for (let n = 1; ; n++) {
    const name = `${n === 1 ? UNTITLED : `${UNTITLED} ${n}`}${extension}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
};
