import { Item } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { TrustedRepositoryRow } from "#renderer/features/repositories/trusted-repository-row.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/repositories")({
  loader: ({ context: { queryClient, queries } }) =>
    queryClient.ensureQueryData(queries.trustedRepositories()),
  component: Repositories,
});

function Repositories() {
  const { queries } = useStarlight();
  const { data: repositories } = useSuspenseQuery(queries.trustedRepositories());

  return (
    <SettingsPage title="Repositories">
      {repositories.length > 0 ? (
        <Item.Group title="Trusted">
          <Item.List>
            {repositories.map((repository) => (
              <TrustedRepositoryRow key={repository.id} repository={repository} />
            ))}
          </Item.List>
        </Item.Group>
      ) : (
        <p className="px-4 text-subtle">
          You haven’t trusted any repositories. To trust one, open a folder in it, then click its name in the
          bottom bar.
        </p>
      )}
    </SettingsPage>
  );
}
