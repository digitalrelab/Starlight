import { album } from "#results/album.ts";
import { film } from "#results/film.ts";
import { poster } from "#results/poster.ts";

export const RESULTS = { album, poster, film };

export type ResultName = keyof typeof RESULTS;
