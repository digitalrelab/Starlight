import { AgentAccess } from "@starlight/contracts";
import { AgentAccessStore } from "@starlight/core";
import { Layer } from "effect";
import { makeSetting } from "./setting.ts";

export const SqliteAgentAccessStoreLive = Layer.effect(AgentAccessStore)(
  makeSetting("agent-access", AgentAccess),
);
