import { cn } from "@starlight/ui";

export const NAME_TEXT = "[font-kerning:none]";

export const splitName = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? { stem: name.slice(0, dot), extension: name.slice(dot) } : { stem: name, extension: "" };
};

export const EntryName = ({ name, className }: { readonly name: string; readonly className?: string }) => {
  const { stem, extension } = splitName(name);
  return (
    <span className={cn("flex min-w-0 whitespace-nowrap", NAME_TEXT, className)}>
      <span className="truncate">{stem}</span>
      {extension}
    </span>
  );
};
