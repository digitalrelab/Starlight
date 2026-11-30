import { Button, cn, Select } from "@starlight/ui";
import { Fragment, type ReactNode } from "react";

interface Props<Value extends string> {
  readonly id: string;
  readonly values: readonly Value[];
  readonly labels: Record<Value, string>;
  readonly swatch?: (value: Value) => ReactNode;
  readonly danger?: Value;
  readonly value: Value;
  readonly onValueChange: (value: Value) => void;
}

export const SettingsSelect = <Value extends string>({
  id,
  values,
  labels,
  swatch,
  danger,
  value,
  onValueChange,
}: Props<Value>) => {
  const renderOption = (option: Value) => (
    <>
      {swatch?.(option)}
      {option === danger ? <span className="text-danger">{labels[option]}</span> : labels[option]}
    </>
  );

  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger id={id} render={<Button intent="secondary" className={cn(swatch && "pl-1.5")} />}>
        {renderOption(value)}
      </Select.Trigger>
      <Select.Popup>
        {values.map((option) => (
          <Fragment key={option}>
            {option === danger ? <Select.Separator /> : null}
            <Select.Item value={option}>{renderOption(option)}</Select.Item>
          </Fragment>
        ))}
      </Select.Popup>
    </Select.Root>
  );
};
