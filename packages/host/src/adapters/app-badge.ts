import { AppBadge } from "@starlight/core";
import { Effect, Layer } from "effect";
import { Desktop } from "./desktop.ts";

export const AppBadgeLive = Layer.effect(AppBadge)(
  Effect.gen(function* () {
    const { showBadge } = yield* Desktop;
    return { show: showBadge };
  }),
);
