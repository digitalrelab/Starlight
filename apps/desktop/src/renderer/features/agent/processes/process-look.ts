import type { AgentProcess } from "@starlight/client";
import { ClipboardIcon, ServerIcon } from "@starlight/icons";
import type { Look } from "#renderer/features/agent/look-icon.tsx";
import { FAILED } from "#renderer/features/agent/status-looks.ts";

const LOOKS: Readonly<Record<AgentProcess["kind"], Look>> = {
  server: { icon: ServerIcon },
  task: { icon: ClipboardIcon },
};

export const processLook = (kind: AgentProcess["kind"], failed = false): Look =>
  failed ? FAILED : LOOKS[kind];
