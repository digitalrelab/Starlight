import { defineStored, oneOf } from "#renderer/lib/storage.ts";

export const thinking = defineStored("thinking", oneOf(["show", "hide"]), "show");
