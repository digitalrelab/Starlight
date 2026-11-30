import { CheckListIcon } from "@hugeicons-pro/core-solid-rounded";
import type { Checks, ChecksStatus } from "@starlight/client";
import { Button, type StatusPillProps } from "@starlight/ui";
import { formatCount, formatNumber } from "#renderer/lib/format.ts";
import { CardFrame, type CardState } from "./card-frame.tsx";

const SHORT_COMMIT = 7;

const statuses: Record<ChecksStatus, StatusPillProps> = {
  waiting: { tone: "neutral", children: "Waiting for checks" },
  running: { tone: "brand", pulse: true, children: "Running" },
  blocked: { tone: "warning", children: "Needs approval" },
  passed: { tone: "success", children: "Passed" },
  failed: { tone: "danger", children: "Failed" },
  cancelled: { tone: "neutral", children: "Cancelled" },
};

const sourceOf = ({ repository, commit }: Checks) => `${repository} · ${commit.slice(0, SHORT_COMMIT)}`;

const describe = (checks: Checks) => {
  const { status, total, finished, failed } = checks;
  switch (status) {
    case "running": {
      const progress = `${formatNumber(finished)} of ${formatCount(total, "check")} done`;
      return failed.length === 0 ? progress : `${progress} · ${formatNumber(failed.length)} failed`;
    }
    case "blocked":
      return "Approve it on GitHub to continue.";
    case "failed":
      return failed.join(", ");
    default:
      return sourceOf(checks);
  }
};

const fixPrompt = (checks: Checks) =>
  `Checks failed on ${sourceOf(checks)}: ${checks.failed.join(", ")}\n${checks.url}\n\nFind out why and fix it.`;

interface Props extends CardState {
  readonly checks: Checks;
  readonly onFix: (prompt: string) => void;
}

export const ChecksCard = ({ checks, onFix, ...state }: Props) => (
  <CardFrame
    {...state}
    icon={CheckListIcon}
    tile="bg-neutral text-default"
    title={checks.title}
    status={statuses[checks.status]}
    description={describe(checks)}
    actions={
      <>
        <Button onClick={() => window.open(checks.url)}>Open</Button>
        {checks.status === "failed" ? (
          <Button intent="secondary" onClick={() => onFix(fixPrompt(checks))}>
            Fix it
          </Button>
        ) : null}
      </>
    }
  />
);
