import { CheckIcon, Icon } from "@starlight/icons";
import { Button } from "@starlight/ui";
import { SecretLabel } from "./secret-label.tsx";

const ICON_SIZE = 14;

interface Props {
  readonly label: string;
  readonly variable: string | null;
  readonly disabled: boolean;
  readonly onReplace: () => void;
}

export const RememberedField = ({ label, variable, disabled, onReplace }: Props) => (
  <div className="flex flex-col gap-1.5">
    <SecretLabel label={label} variable={variable} />
    <div className="flex h-control-lg items-center gap-3 rounded-md bg-neutral pr-1 pl-3">
      <span aria-hidden className="min-w-0 flex-1 truncate tracking-widest text-subtlest select-none">
        ••••••••••••
      </span>
      <span className="flex shrink-0 items-center gap-1.5 text-subtle">
        <Icon icon={CheckIcon} size={ICON_SIZE} className="text-success" />
        Entered earlier
      </span>
      <Button intent="secondary" disabled={disabled} onClick={onReplace}>
        Replace
      </Button>
    </div>
  </div>
);
