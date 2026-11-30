import { Option } from "effect";
import type { AgentWorkspace } from "#ports.ts";
import { FILE_INSTRUCTIONS } from "./file-tools.ts";
import { GIT_COMMAND_INSTRUCTIONS, GIT_INSTRUCTIONS } from "./git-tools.ts";
import { SECRET_INSTRUCTIONS } from "./secret-tools.ts";

const APP_INSTRUCTIONS =
  "You're the assistant inside Starlight, a desktop app for working with files and code. Your replies appear there as Markdown, not in a terminal. Answer clearly and concisely.";

const READ_INSTRUCTIONS = "You can't change the project's files, run commands or change anything in Git.";

const EDIT_INSTRUCTIONS =
  "You can change the project's files with your own tools and run commands. Some changes and commands need the user's OK. If the user refuses one, don't try to do the same thing another way: ask what they want instead.";

const SEPARATE_INSTRUCTIONS =
  "This chat works in a separate Git worktree, with its own branch, so it doesn't affect the user's copy of the project. Only change files and run commands in this chat's folders, never in the original repository or its other worktrees. The worktree doesn't have the user's uncommitted changes or ignored files, so its dependencies may need installing. Starlight may rename the branch early in the chat, so check its current name before you use it.";

export const agentInstructionsFor = (workspace: Option.Option<AgentWorkspace>) =>
  [
    APP_INSTRUCTIONS,
    FILE_INSTRUCTIONS,
    GIT_INSTRUCTIONS,
    ...(Option.isSome(workspace)
      ? [EDIT_INSTRUCTIONS, GIT_COMMAND_INSTRUCTIONS, SECRET_INSTRUCTIONS]
      : [READ_INSTRUCTIONS]),
    ...(Option.exists(workspace, ({ separate }) => separate) ? [SEPARATE_INSTRUCTIONS] : []),
  ].join("\n\n");
