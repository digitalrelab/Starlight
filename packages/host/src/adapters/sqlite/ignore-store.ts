import { IgnorePattern } from "@starlight/contracts";
import { IgnoreStore } from "@starlight/core";
import { Layer, Schema } from "effect";
import { makeSettingStore } from "./setting-store.ts";

export const Patterns = Schema.fromJsonString(Schema.Array(IgnorePattern));

export const SqliteIgnoreStoreLive = Layer.effect(IgnoreStore)(makeSettingStore("ignore-patterns", Patterns));
