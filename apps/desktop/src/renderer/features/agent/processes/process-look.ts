import { ServerStack01Icon, Task01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess } from "@starlight/client";
import type { Look } from "#renderer/features/agent/look-icon.tsx";
import { FAILED } from "#renderer/features/agent/status-looks.ts";

const LOOKS: Readonly<Record<AgentProcess["kind"], Look>> = {
  server: { icon: ServerStack01Icon },
  task: { icon: Task01Icon },
};

export const processLook = (kind: AgentProcess["kind"], failed = false): Look =>
  failed ? FAILED : LOOKS[kind];
