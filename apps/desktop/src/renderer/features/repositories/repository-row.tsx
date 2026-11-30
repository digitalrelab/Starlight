import {
  Alert02Icon,
  ArrowRight01Icon,
  HandIcon,
  PlusMinusSquare01Icon,
} from "@hugeicons-pro/core-stroke-rounded";
import type { RepositoryStatus } from "@starlight/client";
import { cn, Icon, type IconProps } from "@starlight/ui";
import { formatCount } from "#renderer/lib/format.ts";

interface RowProps {
  readonly icon: IconProps["icon"];
  readonly text: string;
  readonly title?: string;
  readonly color?: string;
  readonly detail?: string;
  readonly wraps?: boolean;
  readonly opens?: boolean;
}

export const RepositoryRow = ({
  icon,
  text,
  title,
  color,
  detail,
  wraps = false,
  opens = false,
}: RowProps) => (
  <div title={title} className="flex items-start gap-2 p-1.5 tabular-nums">
    <Icon icon={icon} className={cn("mt-0.5", color ?? "text-subtle")} />
    <span className={cn("min-w-0", wraps ? "wrap-anywhere" : "truncate", color)}>{text}</span>
    {detail ? <span className="shrink-0 text-subtle">{detail}</span> : null}
    {opens ? <Icon icon={ArrowRight01Icon} className="mt-0.5 ml-auto text-subtle" /> : null}
  </div>
);

const rowOf = (status: RepositoryStatus): RowProps => {
  switch (status._tag) {
    case "Blocked":
      return { icon: HandIcon, text: "Needs your OK", color: "text-warning" };
    case "Checking":
      return { icon: PlusMinusSquare01Icon, text: "Checking for changes…", color: "text-subtle" };
    case "Failed":
      return { icon: Alert02Icon, text: status.message, color: "text-danger", wraps: true };
    case "Checked": {
      const total = formatCount(status.total, "change");
      if (status.conflicts > 0) {
        const text = formatCount(status.conflicts, "conflict");
        return { icon: Alert02Icon, text, color: "text-warning", detail: `of ${total}` };
      }
      return status.total > 0
        ? { icon: PlusMinusSquare01Icon, text: total }
        : { icon: PlusMinusSquare01Icon, text: "No changes", color: "text-subtle" };
    }
  }
};

interface StatusRowProps {
  readonly status: RepositoryStatus;
  readonly onViewChanges?: () => void;
}

export const StatusRow = ({ status, onViewChanges }: StatusRowProps) => {
  const row = rowOf(status);
  return onViewChanges && status._tag === "Checked" && status.total > 0 ? (
    <button
      type="button"
      className="w-full rounded-md text-left focus-ring highlighted:bg-neutral-subtle-hovered"
      onClick={onViewChanges}
    >
      <RepositoryRow {...row} opens />
    </button>
  ) : (
    <RepositoryRow {...row} />
  );
};
