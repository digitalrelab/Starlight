import { ServerStack01Icon, Task01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess } from "@starlight/client";

export const PROCESS_ICONS = {
  server: ServerStack01Icon,
  task: Task01Icon,
} satisfies Record<AgentProcess["kind"], unknown>;
