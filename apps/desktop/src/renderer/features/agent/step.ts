import {
  CommandLineIcon,
  GitBranchIcon,
  Globe02Icon,
  PencilEdit01Icon,
  Search01Icon,
} from "@hugeicons-pro/core-stroke-rounded";
import type { MessagePart, ToolPart } from "@starlight/client";

export type Step = Extract<MessagePart, { readonly _tag: "Thinking" | "Tool" }>;

const KINDS = {
  Edit: { icon: PencilEdit01Icon, running: "Editing…", noun: "edit" },
  Command: { icon: CommandLineIcon, running: "Running a command…", noun: "command" },
  Read: { icon: Search01Icon, running: "Looking something up…", noun: "lookup" },
  Setup: { icon: GitBranchIcon, running: "Getting ready…" },
  Web: { icon: Globe02Icon, running: "Searching the web…", noun: "web lookup" },
};

const SUMMARY_KINDS = [KINDS.Edit, KINDS.Command, KINDS.Web, KINDS.Read];

export const kindOf = ({ action = "Read" }: ToolPart) => KINDS[action];

const REFUSED: ReadonlySet<ToolPart["status"]> = new Set(["declined", "blocked"]);

export const countKinds = (tools: ReadonlyArray<ToolPart>) => {
  const counted = tools
    .filter(({ action, status }) => status === "done" || (action !== "Edit" && !REFUSED.has(status)))
    .map(kindOf);
  return SUMMARY_KINDS.map((kind) => ({
    ...kind,
    count: counted.filter((each) => each === kind).length,
  })).filter(({ count }) => count > 0);
};

export const isSetup = (part: MessagePart) => part._tag === "Tool" && part.action === "Setup";

export const timedSince = ({ runningSince, tookMs = 0 }: ToolPart) =>
  runningSince === undefined ? null : runningSince - tookMs;
