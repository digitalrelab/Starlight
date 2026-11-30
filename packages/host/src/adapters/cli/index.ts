import { Clis } from "@starlight/core";
import { Effect, Layer } from "effect";
import { makeCloudflare } from "./cloudflare.ts";
import { makeGitHub } from "./github.ts";

export const ClisLive = Layer.effect(Clis)(Effect.all({ gitHub: makeGitHub, cloudflare: makeCloudflare }));
