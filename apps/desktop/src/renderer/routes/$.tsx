import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/$")({
  loader: () => {
    throw new Error("This page doesn’t exist.");
  },
  errorComponent: () => <Navigate to="/" replace />,
});
