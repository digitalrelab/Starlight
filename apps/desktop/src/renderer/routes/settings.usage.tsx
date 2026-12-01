import { ChartLineData01Icon, DashboardSpeed02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { SegmentedControl, SegmentedControlItem } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RefreshButton } from "#renderer/features/settings/refresh-button.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { CurrentUsage } from "#renderer/features/usage/current-usage.tsx";
import { HistoricalUsage } from "#renderer/features/usage/historical-usage.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

type View = "now" | "history";

export const Route = createFileRoute("/settings/usage")({
  validateSearch: (search): { view?: "history" } => (search["view"] === "history" ? { view: "history" } : {}),
  loader: ({ context: { queryClient, queries } }) => {
    void queryClient.prefetchQuery(queries.usageHistory());
    return queryClient.ensureQueryData(queries.agentProviders());
  },
  component: Usage,
});

function Usage() {
  const { queries } = useStarlight();
  const view: View = Route.useSearch().view ?? "now";
  const navigate = Route.useNavigate();
  const { refetch, isFetching } = useQuery(queries.agentUsage());

  return (
    <SettingsPage
      title="Usage"
      titleActions={<RefreshButton refreshing={isFetching} onRefresh={() => void refetch()} />}
      actions={
        <SegmentedControl<View>
          value={view}
          onValueChange={(next) =>
            void navigate({ search: next === "history" ? { view: next } : {}, replace: true })
          }
          aria-label="View"
        >
          <SegmentedControlItem value="now" icon={DashboardSpeed02Icon} label="Now" />
          <SegmentedControlItem value="history" icon={ChartLineData01Icon} label="History" />
        </SegmentedControl>
      }
    >
      {view === "history" ? <HistoricalUsage /> : <CurrentUsage />}
    </SettingsPage>
  );
}
