import { Item } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RepositoryRow } from "#renderer/features/repositories/repository-row.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/repositories")({
  loader: ({ context: { queryClient, queries } }) => queryClient.query(queries.repositories()),
  component: Repositories,
});

function Repositories() {
  const { queries } = useStarlight();
  const { data: repositories } = useSuspenseQuery(queries.repositories());

  return (
    <SettingsPage title="Repositories">
      {repositories.length > 0 ? (
        <Item.List>
          {repositories.map((repository) => (
            <RepositoryRow key={repository.id} repository={repository} />
          ))}
        </Item.List>
      ) : (
        <p className="px-4 text-subtle">No repositories yet. Project folders that use Git show up here.</p>
      )}
    </SettingsPage>
  );
}
