import { AgentAccess } from "@starlight/contracts";
import { AgentAccessStore } from "@starlight/core";
import { Layer } from "effect";
import { makeSettingStore } from "./setting-store.ts";

export const SqliteAgentAccessStoreLive = Layer.effect(AgentAccessStore)(
  makeSettingStore("agent-access", AgentAccess),
);
