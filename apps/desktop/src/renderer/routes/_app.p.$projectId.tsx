import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/p/$projectId")({
  loader: ({ context: { queryClient, queries }, params }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.project(params.projectId)),
      queryClient.ensureQueryData(queries.chats(params.projectId)),
      queryClient.ensureQueryData(queries.favorites(params.projectId)),
    ]),
});
