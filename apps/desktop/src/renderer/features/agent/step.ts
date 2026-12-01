import type { MessagePart, ToolPart } from "@starlight/client";
import { GitBranchIcon, GlobeIcon, PencilIcon, SearchIcon, TerminalIcon } from "@starlight/icons";

export type Step = Extract<MessagePart, { readonly _tag: "Thinking" | "Tool" }>;

const KINDS = {
  Edit: { icon: PencilIcon, running: "Editing…", noun: "edit" },
  Command: { icon: TerminalIcon, running: "Running a command…", noun: "command" },
  Read: { icon: SearchIcon, running: "Looking something up…", noun: "lookup" },
  Setup: { icon: GitBranchIcon, running: "Getting ready…" },
  Web: { icon: GlobeIcon, running: "Searching the web…", noun: "web lookup" },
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
