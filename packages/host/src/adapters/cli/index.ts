import { Clis, CloudflareCli } from "@starlight/core";
import { Context, Effect, Layer } from "effect";
import { makeCloudflare } from "./cloudflare.ts";
import { makeGitHub } from "./github.ts";

export const ClisLive = Layer.effectContext(
  Effect.gen(function* () {
    const gitHub = yield* makeGitHub;
    const { cli, connect, signOut } = yield* makeCloudflare;
    return Context.make(Clis, { gitHub, cloudflare: cli }).pipe(
      Context.add(CloudflareCli, { connect, signOut }),
    );
  }),
);
