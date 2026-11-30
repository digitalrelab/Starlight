import {
  CommandLineIcon,
  GitBranchIcon,
  Globe02Icon,
  PencilEdit01Icon,
  Search01Icon,
} from "@hugeicons-pro/core-stroke-rounded";
import type { MessagePart } from "@starlight/client";

export type Step = Extract<MessagePart, { readonly _tag: "Thinking" | "Tool" }>;
export type ToolStep = Extract<Step, { readonly _tag: "Tool" }>;

const KINDS = {
  Edit: { icon: PencilEdit01Icon, running: "Editing…", noun: "edit" },
  Command: { icon: CommandLineIcon, running: "Running a command…", noun: "command" },
  Read: { icon: Search01Icon, running: "Looking something up…", noun: "lookup" },
  Setup: { icon: GitBranchIcon, running: "Getting ready…", noun: "step" },
  Web: { icon: Globe02Icon, running: "Searching the web…", noun: "web lookup" },
  Result: { icon: PencilEdit01Icon, running: "Preparing the result…", noun: "result" },
};

export const kindOf = ({ action = "Read" }: ToolStep) => KINDS[action];

export type ResultStep = ToolStep & { readonly result: NonNullable<ToolStep["result"]> };

export const isResult = (part: MessagePart): part is ResultStep =>
  part._tag === "Tool" && part.result !== undefined;

export const isRejectedResult = (part: MessagePart) =>
  part._tag === "Tool" && part.action === "Result" && part.status === "failed";

export const isSetup = (part: MessagePart) => part._tag === "Tool" && part.action === "Setup";

export const isRunning = (part: MessagePart): part is ToolStep & { readonly status: "running" } =>
  part._tag === "Tool" && part.status === "running";
