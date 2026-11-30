import { ChatTitleSource } from "@starlight/contracts";
import { ChatTitleSourceStore } from "@starlight/core";
import { Layer, Schema } from "effect";
import { makeSettingStore } from "./setting-store.ts";

export const SqliteChatTitleSourceStoreLive = Layer.effect(ChatTitleSourceStore)(
  makeSettingStore("chat-titles", Schema.fromJsonString(ChatTitleSource)),
);
