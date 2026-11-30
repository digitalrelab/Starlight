import { LiveCardReader } from "@starlight/core";
import { Effect, Layer } from "effect";
import { makeGitHubChecks } from "./github-checks.ts";

export const LiveCardReaderLive = Layer.effect(LiveCardReader)(
  Effect.gen(function* () {
    const readGitHubChecks = yield* makeGitHubChecks;
    return {
      read: (target) => {
        switch (target._tag) {
          case "GitHubChecks":
            return readGitHubChecks(target);
        }
      },
    };
  }),
);
