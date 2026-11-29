import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { cn } from "cn";
import { type ComponentProps, type KeyboardEvent, useState } from "react";
import {
  type ChevronProps,
  type DateRange,
  DayPicker,
  type DayPickerProps,
  type MonthCaptionProps,
  useDayPicker,
} from "react-day-picker";
import { Button } from "./button.tsx";
import { Icon } from "./icon.tsx";
import { Select } from "./select.tsx";

const MONTHS = 2;
const YEARS_BACK = 100;

const ENDPOINT = "[&>button]:bg-selected-bold [&>button]:text-inverse [&>button]:hover:bg-selected-bold";

const CLASS_NAMES = {
  months: "flex gap-4",
  month: "grid grid-cols-[var(--spacing-control-sm)_1fr_var(--spacing-control-sm)] gap-y-1",
  month_caption: "col-start-2 row-start-1 flex h-control items-center justify-center",
  button_previous: "col-start-1 row-start-1 self-center",
  button_next: "col-start-3 row-start-1 self-center",
  month_grid: "col-span-3 border-separate border-spacing-0",
  weekday: "size-8 p-0 text-sm font-normal text-subtlest",
  day: "size-8 p-0 text-center",
  day_button: "size-8 rounded-md tabular-nums focus-ring hover:bg-neutral-subtle-hovered disabled:opacity-50",
  today: "text-brand",
  hidden: "invisible",
  range_start: cn("rounded-l-md bg-selected", ENDPOINT),
  range_middle: "bg-selected text-selected",
  range_end: cn("rounded-r-md bg-selected", ENDPOINT),
} satisfies DayPickerProps["classNames"];

const monthFormat = new Intl.DateTimeFormat(undefined, { month: "long" });

const addMonths = (date: Date, months: number) => new Date(date.getFullYear(), date.getMonth() + months, 1);

const Chevron = ({ orientation }: ChevronProps) => (
  <Icon icon={orientation === "right" ? ArrowRight01Icon : ArrowLeft01Icon} />
);

const NavButton = ({ className, ...props }: ComponentProps<"button">) => (
  <button
    {...props}
    className={cn(
      "flex size-control-sm items-center justify-center rounded-md focus-ring hover:bg-neutral-subtle-hovered aria-disabled:opacity-50",
      className,
    )}
  />
);

interface Option {
  readonly value: string;
  readonly label: string;
}

interface CaptionSelectProps {
  readonly value: string;
  readonly options: ReadonlyArray<Option>;
  readonly onChange: (value: string) => void;
}

const CaptionSelect = ({ value, options, onChange }: CaptionSelectProps) => (
  <Select.Root value={value} onValueChange={onChange}>
    <Select.Trigger render={<Button className="px-1.5" />}>
      {options.find((option) => option.value === value)?.label}
    </Select.Trigger>
    <Select.Popup>
      {options.map((option) => (
        <Select.Item key={option.value} value={option.value}>
          {option.label}
        </Select.Item>
      ))}
    </Select.Popup>
  </Select.Root>
);

const MonthCaption = ({ calendarMonth: { date }, displayIndex, className }: MonthCaptionProps) => {
  const { goToMonth, dayPickerProps } = useDayPicker();
  const { endMonth = date } = dayPickerProps;
  const lastStart = addMonths(endMonth, 1 - MONTHS);
  const show = (year: number, month: number) => {
    const start = new Date(year, month - displayIndex, 1);
    goToMonth(start > lastStart ? lastStart : start);
  };
  const months = Array.from({ length: 12 }, (_, month) => ({
    value: String(month),
    label: monthFormat.format(new Date(2000, month, 1)),
  }));
  const years = Array.from({ length: YEARS_BACK + 1 }, (_, back) => {
    const year = String(endMonth.getFullYear() - back);
    return { value: year, label: year };
  });
  return (
    <div className={className}>
      <CaptionSelect
        value={String(date.getMonth())}
        options={months}
        onChange={(month) => show(date.getFullYear(), Number(month))}
      />
      <CaptionSelect
        value={String(date.getFullYear())}
        options={years}
        onChange={(year) => show(Number(year), date.getMonth())}
      />
    </div>
  );
};

const COMPONENTS = {
  Chevron,
  MonthCaption,
  PreviousMonthButton: NavButton,
  NextMonthButton: NavButton,
} satisfies DayPickerProps["components"];

const spanning = (a: Date, b: Date) => (a <= b ? { from: a, to: b } : { from: b, to: a });

export interface RangeCalendarProps {
  readonly today: Date;
  readonly selected: DateRange;
  readonly onSelect: (range: { readonly from: Date; readonly to: Date }) => void;
}

export const RangeCalendar = ({ today, selected, onSelect }: RangeCalendarProps) => {
  const [anchor, setAnchor] = useState<Date>();
  const [target, setTarget] = useState<Date>();

  const pick = (day: Date) => {
    if (anchor) onSelect(spanning(anchor, day));
    else setTarget(day);
    setAnchor(anchor ? undefined : day);
  };

  const track = (day: Date) => {
    if (anchor) setTarget(day);
  };

  const stop = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !anchor) return;
    event.stopPropagation();
    setAnchor(undefined);
  };

  return (
    <div onMouseLeave={() => setTarget(anchor)} onKeyDown={stop}>
      <DayPicker
        mode="range"
        navLayout="around"
        numberOfMonths={MONTHS}
        classNames={CLASS_NAMES}
        components={COMPONENTS}
        startMonth={new Date(today.getFullYear() - YEARS_BACK, 0, 1)}
        endMonth={today}
        disabled={{ after: today }}
        defaultMonth={addMonths(selected.to ?? selected.from ?? today, 1 - MONTHS)}
        selected={anchor ? spanning(anchor, target ?? anchor) : selected}
        onSelect={(_range, day) => pick(day)}
        onDayMouseEnter={track}
        onDayFocus={track}
      />
    </div>
  );
};
