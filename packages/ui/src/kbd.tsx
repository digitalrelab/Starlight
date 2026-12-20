import { keyLabel } from "@starlight/keyboard";
import { cn } from "cn";

export type Shortcut = ReadonlyArray<string>;

interface Props {
  readonly shortcut: Shortcut;
  readonly className?: string;
}

export const Kbd = ({ shortcut, className }: Props) => (
  <kbd className={cn("inline-flex gap-0.5 font-sans", className)}>
    {shortcut.map((key) => (
      <span key={key} className="min-w-4 rounded-sm bg-neutral px-1 text-center text-xs text-subtle">
        {keyLabel(key)}
      </span>
    ))}
  </kbd>
);
