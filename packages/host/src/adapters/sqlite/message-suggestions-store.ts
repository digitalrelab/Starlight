import { MessageSuggestionsStore } from "@starlight/core";
import { Layer, Schema } from "effect";
import { makeSettingStore } from "./setting-store.ts";

export const SqliteMessageSuggestionsStoreLive = Layer.effect(MessageSuggestionsStore)(
  makeSettingStore("message-suggestions", Schema.fromJsonString(Schema.Boolean)),
);
