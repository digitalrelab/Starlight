import { Input } from "@starlight/ui";
import { type ReactNode, type SyntheticEvent, useState } from "react";

interface Props {
  readonly label: string;
  readonly heading: ReactNode;
  readonly value: string;
  readonly disabled: boolean;
  readonly onChange: (value: string) => void;
}

export const SecretField = ({ label, heading, value, disabled, onChange }: Props) => {
  const [refused, setRefused] = useState(false);
  const refuseLines = (event: SyntheticEvent, data: DataTransfer) => {
    if (!/[\r\n]/.test(data.getData("text").trim())) return;
    event.preventDefault();
    setRefused(true);
  };

  return (
    <label className="flex flex-col gap-1">
      {heading}
      <Input
        type="password"
        autoComplete="off"
        aria-label={label}
        placeholder={heading ? undefined : label}
        disabled={disabled}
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
