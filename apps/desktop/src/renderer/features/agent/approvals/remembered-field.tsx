import { Button } from "@starlight/ui";

interface Props {
  readonly label: string;
  readonly variable: string | null;
  readonly disabled: boolean;
  readonly onReplace: () => void;
}

export const RememberedField = ({ label, variable, disabled, onReplace }: Props) => (
  <div className="flex items-center justify-between gap-4 rounded-md bg-neutral pl-2.5">
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 wrap-anywhere">
      {label}
      <span className="text-subtle">Entered earlier</span>
      {variable ? <span className="font-mono text-accent-yellow">{variable}</span> : null}
    </span>
    <Button disabled={disabled} onClick={onReplace}>
      Replace
    </Button>
  </div>
);
