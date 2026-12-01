import { type Entry, fileKindOf, type ItemKind } from "@starlight/client";
import {
  ArchiveSolidIcon,
  AudioWaveSolidIcon,
  CubeSolidIcon,
  DocumentSolidIcon,
  FileSolidIcon,
  FolderSolidIcon,
  FontSolidIcon,
  Icon,
  type IconProps,
  ImageSolidIcon,
  MarkdownIcon,
  PdfSolidIcon,
  PenNibSolidIcon,
  PresentationSolidIcon,
  SpreadsheetSolidIcon,
  VideoSolidIcon,
} from "@starlight/icons";
import { cn } from "@starlight/ui";

interface KindDefinition {
  readonly label: string;
  readonly icon: IconProps["icon"];
  readonly className: string;
}

const KINDS: Readonly<Record<ItemKind, KindDefinition>> = {
  folder: { label: "Folder", icon: FolderSolidIcon, className: "text-accent-blue" },
  image: { label: "Image", icon: ImageSolidIcon, className: "text-accent-green" },
  video: { label: "Video", icon: VideoSolidIcon, className: "text-accent-pink" },
  audio: { label: "Audio", icon: AudioWaveSolidIcon, className: "text-accent-purple" },
  pdf: { label: "PDF", icon: PdfSolidIcon, className: "text-accent-red" },
  document: { label: "Document", icon: DocumentSolidIcon, className: "text-accent-cyan" },
  markdown: { label: "Markdown", icon: MarkdownIcon, className: "text-default" },
  spreadsheet: { label: "Spreadsheet", icon: SpreadsheetSolidIcon, className: "text-accent-teal" },
  presentation: { label: "Presentation", icon: PresentationSolidIcon, className: "text-accent-orange" },
  design: { label: "Design", icon: PenNibSolidIcon, className: "text-accent-magenta" },
  archive: { label: "Archive", icon: ArchiveSolidIcon, className: "text-accent-yellow" },
  font: { label: "Font", icon: FontSolidIcon, className: "text-accent-indigo" },
  "3d": { label: "3D model", icon: CubeSolidIcon, className: "text-accent-lime" },
  other: { label: "File", icon: FileSolidIcon, className: "text-accent-gray" },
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
