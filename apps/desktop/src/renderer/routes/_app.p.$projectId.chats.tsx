import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/p/$projectId/chats")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/p/$projectId", params, replace: true });
  },
});
