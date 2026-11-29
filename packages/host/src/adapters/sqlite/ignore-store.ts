import { IgnorePattern } from "@starlight/contracts";
import { IgnoreStore } from "@starlight/core";
import { Layer, Schema } from "effect";
import { makeSetting } from "./setting.ts";

export const Patterns = Schema.fromJsonString(Schema.Array(IgnorePattern));

export const SqliteIgnoreStoreLive = Layer.effect(IgnoreStore)(makeSetting("ignore-patterns", Patterns));
