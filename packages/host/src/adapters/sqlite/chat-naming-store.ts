import { ChatNaming } from "@starlight/contracts";
import { ChatNamingStore } from "@starlight/core";
import { Layer, Schema } from "effect";
import { makeSettingStore } from "./setting-store.ts";

export const SqliteChatNamingStoreLive = Layer.effect(ChatNamingStore)(
  makeSettingStore("chat-naming", Schema.fromJsonString(ChatNaming)),
);
