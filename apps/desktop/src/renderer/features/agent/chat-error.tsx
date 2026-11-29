import { ChatNotFound } from "@starlight/client";
import { type ErrorComponentProps, Navigate, useParams } from "@tanstack/react-router";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { PageError } from "#renderer/features/shell/page-error.tsx";

export const ChatError = ({ error }: ErrorComponentProps) => {
  const { projectId } = useParams({ from: "/_app/p/$projectId" });
  return error instanceof ChatNotFound ? (
    <Navigate {...newChatLink(projectId)} replace />
  ) : (
    <PageError error={error} />
  );
};
