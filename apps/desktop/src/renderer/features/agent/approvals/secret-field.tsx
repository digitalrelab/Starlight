import { EyeIcon } from "@starlight/icons";
import { IconButton, Input } from "@starlight/ui";
import { type SyntheticEvent, useId, useState } from "react";
import { SecretRow } from "./secret-row.tsx";

interface Props {
  readonly label: string;
  readonly detail: string | null;
  readonly placeholder: string | null;
  readonly variable: string | null;
  readonly value: string;
  readonly disabled: boolean;
  readonly autoFocus: boolean;
  readonly onChange: (value: string) => void;
}

export const SecretField = ({
  label,
  detail,
  placeholder,
  variable,
  value,
  disabled,
  autoFocus,
  onChange,
}: Props) => {
  const id = useId();
  const [refused, setRefused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const refuseLines = (event: SyntheticEvent, data: DataTransfer) => {
    if (!/[\r\n]/.test(data.getData("text").trim())) return;
    event.preventDefault();
    setRefused(true);
  };

  return (
    <SecretRow htmlFor={id} label={label} detail={detail} variable={variable}>
      <Input
        id={id}
        size="lg"
        type={revealed ? "text" : "password"}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder ?? "Paste it here"}
        disabled={disabled}
        autoFocus={autoFocus}
        value={value}
        onValueChange={(next) => {
          onChange(next);
          setRefused(false);
        }}
        onPaste={(event) => refuseLines(event, event.clipboardData)}
        onDrop={(event) => refuseLines(event, event.dataTransfer)}
        end={
          <IconButton
            type="button"
            icon={EyeIcon}
            label={revealed ? "Hide secret" : "Show secret"}
            aria-pressed={revealed}
            disabled={disabled}
            onClick={() => setRevealed(!revealed)}
          />
        }
      />
      {refused ? <span className="text-danger">Secrets can’t have more than one line.</span> : null}
    </SecretRow>
  );
};
