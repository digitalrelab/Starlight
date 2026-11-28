import { Renditions } from "@starlight/core";
import { Effect, Layer } from "effect";
import { Desktop } from "./desktop.ts";

export const RenditionsLive = Layer.effect(Renditions)(
  Effect.gen(function* () {
    const { rendition } = yield* Desktop;
    return { read: rendition };
  }),
);
