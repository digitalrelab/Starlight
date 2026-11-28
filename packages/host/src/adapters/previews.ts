import { Previews } from "@starlight/core";
import { Effect, Layer } from "effect";
import { Desktop } from "./desktop.ts";

export const PreviewsLive = Layer.effect(Previews)(
  Effect.gen(function* () {
    const { preview } = yield* Desktop;
    return { read: preview };
  }),
);
