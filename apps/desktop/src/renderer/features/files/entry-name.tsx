import type { Entry } from "@starlight/client";
import { cn } from "@starlight/ui";

export const NAME_TEXT = "[font-kerning:none]";

const EXTENSION = /(?<=.)\.[^.\s]{1,16}$/;

type Named = Pick<Entry, "name" | "kind">;

export const splitName = ({ name, kind }: Named) => {
  const extension = (kind === "directory" ? undefined : EXTENSION.exec(name)?.[0]) ?? "";
  return { stem: name.slice(0, name.length - extension.length), extension };
};

interface EntryNameProps {
  readonly entry: Named;
  readonly className?: string;
}

export const EntryName = ({ entry, className }: EntryNameProps) => {
  const { stem, extension } = splitName(entry);
  return (
    <span className={cn("flex min-w-0", NAME_TEXT, className)}>
      <span className="truncate">{stem}</span>
      <span className="max-w-full shrink-0 truncate">{extension}</span>
    </span>
  );
};

interface PlacedNameProps {
  readonly entry: Named;
  readonly location: string | undefined;
}

export const PlacedName = ({ entry, location }: PlacedNameProps) =>
  location === undefined ? (
    <EntryName entry={entry} />
  ) : (
    <span className="flex min-w-0 flex-1 items-baseline gap-2">
      <EntryName entry={entry} />
      <span className="min-w-0 flex-1 truncate text-sm text-subtlest" title={location}>
        {location}
      </span>
    </span>
  );
