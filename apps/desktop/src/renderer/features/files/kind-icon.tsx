import {
  Archive01Icon,
  AudioWave01Icon,
  CubeIcon,
  File01Icon,
  File02Icon,
  Folder01Icon,
  GridTableIcon,
  Image01Icon,
  Pdf01Icon,
  PenTool03Icon,
  PresentationBarChart01Icon,
  TextFontIcon,
  Video01Icon,
} from "@hugeicons-pro/core-solid-rounded";
import { type Entry, fileKindOf, type ItemKind } from "@starlight/client";
import { cn, Icon, type IconProps } from "@starlight/ui";
import { MarkdownIcon } from "./markdown-icon.ts";

interface KindDefinition {
  readonly label: string;
  readonly icon: IconProps["icon"];
  readonly className: string;
}

const KINDS: Readonly<Record<ItemKind, KindDefinition>> = {
  folder: { label: "Folder", icon: Folder01Icon, className: "text-accent-blue" },
  image: { label: "Image", icon: Image01Icon, className: "text-accent-green" },
  video: { label: "Video", icon: Video01Icon, className: "text-accent-pink" },
  audio: { label: "Audio", icon: AudioWave01Icon, className: "text-accent-purple" },
  pdf: { label: "PDF", icon: Pdf01Icon, className: "text-accent-red" },
  document: { label: "Document", icon: File02Icon, className: "text-accent-cyan" },
  markdown: { label: "Markdown", icon: MarkdownIcon, className: "text-default" },
  spreadsheet: { label: "Spreadsheet", icon: GridTableIcon, className: "text-accent-teal" },
  presentation: { label: "Presentation", icon: PresentationBarChart01Icon, className: "text-accent-orange" },
  design: { label: "Design", icon: PenTool03Icon, className: "text-accent-magenta" },
  archive: { label: "Archive", icon: Archive01Icon, className: "text-accent-yellow" },
  font: { label: "Font", icon: TextFontIcon, className: "text-accent-indigo" },
  "3d": { label: "3D model", icon: CubeIcon, className: "text-accent-lime" },
  other: { label: "File", icon: File01Icon, className: "text-accent-gray" },
};

export const itemKinds = Object.keys(KINDS) as ReadonlyArray<ItemKind>;

export const isItemKind = (value: string): value is ItemKind => itemKinds.some((kind) => kind === value);

export const itemKindOf = (entry: Pick<Entry, "kind" | "name">): ItemKind =>
  entry.kind === "directory" ? "folder" : fileKindOf(entry.name);

export const kindLabelOf = (kind: ItemKind) => KINDS[kind].label;

interface KindIconProps extends Omit<IconProps, "icon"> {
  readonly kind: ItemKind;
}

export const KindIcon = ({ kind, className, ...props }: KindIconProps) => (
  <Icon icon={KINDS[kind].icon} className={cn(KINDS[kind].className, className)} {...props} />
);
