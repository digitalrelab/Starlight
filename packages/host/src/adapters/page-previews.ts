import { PagePreviews } from "@starlight/core";
import { Effect, Layer } from "effect";
import { Desktop } from "./desktop.ts";

export const PagePreviewsLive = Layer.effect(PagePreviews)(
  Effect.gen(function* () {
    const { previewPage } = yield* Desktop;
    return { render: previewPage };
  }),
);
