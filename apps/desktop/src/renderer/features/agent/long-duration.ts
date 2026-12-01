import { SECOND_MS } from "#renderer/lib/format.ts";

const LONG_MS = 10 * SECOND_MS;

export const isLong = (ms: number) => ms >= LONG_MS;
