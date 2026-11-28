import { ChartLineData01Icon, DashboardSpeed02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { SegmentedControl, SegmentedControlItem } from "@starlight/ui";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RefreshButton } from "#renderer/features/settings/refresh-button.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { ProviderHistory } from "#renderer/features/usage/provider-history.tsx";
import { ProviderUsage } from "#renderer/features/usage/provider-usage.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { MINUTE_MS } from "#renderer/lib/format.ts";
import { useNow } from "#renderer/lib/use-now.ts";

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
  const { data: providers } = useSuspenseQuery(queries.agentProviders());
  const { data: usage, refetch, isFetching, isError: usageFailed } = useQuery(queries.agentUsage());
  const { data: history, isError: historyFailed } = useQuery({
    ...queries.usageHistory(),
    enabled: view === "history",
  });
  const now = useNow(MINUTE_MS);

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
      {providers.map((provider) =>
        view === "history" ? (
          <ProviderHistory
            key={provider.id}
            provider={provider}
            history={history}
            failed={historyFailed}
            now={now}
          />
        ) : (
          <ProviderUsage
            key={provider.id}
            provider={provider}
            usage={usage?.find((entry) => entry.provider === provider.id)?.usage}
            failed={usageFailed}
            now={now}
          />
        ),
      )}
    </SettingsPage>
  );
}
