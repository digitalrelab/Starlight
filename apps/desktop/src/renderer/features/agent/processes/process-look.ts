import { ServerStack01Icon, Task01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess } from "@starlight/client";
import { FAILED } from "#renderer/features/agent/status-looks.ts";
import type { StepLook } from "#renderer/features/agent/step-line.tsx";

const LOOKS: Readonly<Record<AgentProcess["kind"], StepLook>> = {
  server: { icon: ServerStack01Icon },
  task: { icon: Task01Icon },
};

export const processLook = (kind: AgentProcess["kind"], failed: boolean): StepLook =>
  failed ? FAILED : LOOKS[kind];
