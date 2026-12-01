import { ChatId, ProcessEnded } from "@starlight/contracts";
import { HeldWorkStore } from "@starlight/core";
import { Layer, Schema } from "effect";
import { makeSettingStore } from "./setting-store.ts";

const HeldWork = Schema.Struct({
  savedAt: Schema.Number,
  queues: Schema.Array(ChatId),
  replies: Schema.Array(Schema.Struct({ chatId: ChatId, causes: Schema.Array(ProcessEnded) })),
});

export const SqliteHeldWorkStoreLive = Layer.effect(HeldWorkStore)(
  makeSettingStore("held-work", Schema.fromJsonString(Schema.NullOr(HeldWork))),
);
