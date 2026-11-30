import type { ChatResult } from "@starlight/client";
import { cn } from "@starlight/ui";
import { formatNumber } from "#renderer/lib/format.ts";

type Numbers = NonNullable<ChatResult["numbers"]>;

const differenceOf = (numbers: Numbers) => {
  const [first, last, ...others] = numbers;
  if (!first || !last || others.length > 0 || first.value === 0 || first.unit !== last.unit) return null;
  const percent = Math.round((Math.abs(last.value - first.value) / first.value) * 100);
  if (percent === 0) return "About the same";
  return `${formatNumber(percent)}% ${last.value < first.value ? "less" : "more"}`;
};

export const ResultNumbers = ({ numbers }: { readonly numbers: Numbers }) => {
  const largest = Math.max(...numbers.map(({ value }) => value));
  const difference = differenceOf(numbers);
  return (
    <div className="flex flex-col gap-4 p-4">
      {difference ? <p className="text-2xl font-semibold tabular-nums">{difference}</p> : null}
      <dl className="flex flex-col gap-3 tabular-nums">
        {numbers.map(({ label, value, unit }, index) => (
          <div key={index} className="flex flex-col gap-1.5">
            <div className="flex justify-between gap-3">
              <dt className="text-subtle">{label}</dt>
              <dd className="font-medium">
                {formatNumber(value)} {unit}
              </dd>
            </div>
            <dd
              aria-hidden
              className={cn(
                "h-3 min-w-px rounded-xs",
                index === numbers.length - 1 ? "bg-brand-bold" : "bg-neutral-bold",
              )}
              style={{ width: `${largest === 0 ? 0 : (value / largest) * 100}%` }}
            />
          </div>
        ))}
      </dl>
      <p className="text-xs text-subtlest">Numbers reported by the agent</p>
    </div>
  );
};
