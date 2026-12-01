import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";
import { RESULTS } from "#results/results.ts";

export const getStaticPaths = (() =>
  Object.entries(RESULTS).map(([name, draw]) => ({
    params: { name },
    props: { draw },
  }))) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET: APIRoute<Props> = ({ props }) =>
  new Response(props.draw(), { headers: { "Content-Type": "image/svg+xml" } });
