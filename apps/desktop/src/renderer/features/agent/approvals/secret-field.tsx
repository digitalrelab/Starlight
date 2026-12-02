import { Input } from "@starlight/ui";
import { type SyntheticEvent, useState } from "react";

interface Props {
  readonly label: string;
  readonly showsLabel: boolean;
  readonly variable: string | null;
  readonly value: string;
  readonly disabled: boolean;
  readonly autoFocus: boolean;
  readonly onChange: (value: string) => void;
}

export const SecretField = ({ label, showsLabel, variable, value, disabled, autoFocus, onChange }: Props) => {
  const [refused, setRefused] = useState(false);
  const refuseLines = (event: SyntheticEvent, data: DataTransfer) => {
    if (!/[\r\n]/.test(data.getData("text").trim())) return;
    event.preventDefault();
    setRefused(true);
  };

  return (
    <label className="flex flex-col gap-1">
      {showsLabel ? (
        <span className="flex items-baseline justify-between gap-4 wrap-anywhere text-subtle">
          {label}
          {variable ? <span className="font-mono text-accent-yellow">{variable}</span> : null}
        </span>
      ) : null}
      <Input
        type="password"
        autoComplete="off"
        aria-label={label}
        placeholder={showsLabel ? undefined : label}
        disabled={disabled}
        autoFocus={autoFocus}
        value={value}
        onValueChange={(next) => {
          onChange(next);
          setRefused(false);
        }}
        onPaste={(event) => refuseLines(event, event.clipboardData)}
        onDrop={(event) => refuseLines(event, event.dataTransfer)}
      />
      {refused ? <span className="text-danger">Secrets can’t have more than one line.</span> : null}
    </label>
  );
};
