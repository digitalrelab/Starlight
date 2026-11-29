import { Input, Menu, RangeCalendar } from "@starlight/ui";
import { useRef, useState } from "react";
import { dayOf, startOfDay, useToday } from "#renderer/lib/days.ts";
import type { CustomRange } from "./facets.tsx";
import type { RangeDraft } from "./ranges.ts";

const EMPTY: RangeDraft = { low: "", high: "" };

const SIDES = [
  { side: "low", label: "From" },
  { side: "high", label: "To" },
] as const;

interface DraftProps {
  readonly draft: RangeDraft;
  readonly onChange: (draft: RangeDraft) => void;
}

const dateOf = (day: string) => (day === "" ? undefined : new Date(startOfDay(day)));

const DayRange = ({ draft, onChange }: DraftProps) => (
  <RangeCalendar
    today={new Date(useToday())}
    selected={{ from: dateOf(draft.low), to: dateOf(draft.high) }}
    onSelect={({ from, to }) => onChange({ low: dayOf(from), high: dayOf(to) })}
  />
);

const AmountRange = ({ draft, onChange }: DraftProps) => (
  <div className="flex w-64 gap-2">
    {SIDES.map(({ side, label }) => (
      <label key={side} className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm text-subtle">{label}</span>
        <Input
          autoFocus={side === "low"}
          placeholder="No limit"
          value={draft[side]}
          onValueChange={(value) => onChange({ ...draft, [side]: value })}
        />
      </label>
    ))}
  </div>
);

const EDITORS = { days: DayRange, amounts: AmountRange };

interface Props {
  readonly custom: CustomRange;
  readonly current: string | undefined;
  readonly onApply: (value: string) => void;
}

export const RangeEditor = ({ custom: { kind, ranges }, current, onApply }: Props) => {
  const [draft, setDraft] = useState(() => (current === undefined ? null : ranges.draftOf(current)) ?? EMPTY);
  const apply = useRef<HTMLDivElement>(null);
  const value = ranges.compose(draft);
  const Editor = EDITORS[kind];
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        apply.current?.click();
      }}
    >
      <Editor draft={draft} onChange={setDraft} />
      <Menu.PanelAction
        ref={apply}
        disabled={value === null}
        onClick={() => {
          if (value !== null) onApply(value);
        }}
      >
        {value === null ? "Apply" : ranges.labelOf(value)}
      </Menu.PanelAction>
    </form>
  );
};
