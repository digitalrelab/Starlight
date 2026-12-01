import { DashboardSpeed02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProviderUsage } from "@starlight/client";
import { useStore } from "@starlight/store";
import { CornerDot, IconButton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { defineLauncher } from "#renderer/features/navigation/launchers.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { paceOf } from "./pace.ts";
import { UsageDialog } from "./usage-dialog.tsx";

const isOpen = defineLauncher();

const isAlmostOut = (providers: ReadonlyArray<AgentProviderUsage>) => {
  const now = Date.now();
  return providers.some(
    ({ usage }) =>
      usage._tag === "Metered" &&
      usage.windows.some((window) => {
        const { tone, resetsIn } = paceOf(window, now);
        return tone === "danger" && resetsIn !== 0;
      }),
  );
};

export const UsageButton = () => {
  const { queries } = useStarlight();
  const { data: almostOut = false } = useQuery({
    ...queries.agentUsage(),
    enabled: false,
    select: isAlmostOut,
  });

  useEffect(() => () => isOpen.set(false), []);

  return (
    <>
      <span className="relative inline-flex">
        <IconButton
          icon={DashboardSpeed02Icon}
          label={almostOut ? "Usage (almost out)" : "Usage"}
          aria-haspopup="dialog"
          onClick={() => isOpen.set(true)}
        />
        {almostOut ? <CornerDot className="bg-danger-bold" /> : null}
      </span>
      <UsageDialog open={useStore(isOpen)} onOpenChange={isOpen.set} />
    </>
  );
};
