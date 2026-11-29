import { ChatNotFound } from "@starlight/client";
import { type ErrorComponentProps, Navigate } from "@tanstack/react-router";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { PageError } from "#renderer/features/shell/page-error.tsx";

export const ChatError = ({ error }: ErrorComponentProps) =>
  error instanceof ChatNotFound ? <Navigate {...newChatLink(null)} replace /> : <PageError error={error} />;
