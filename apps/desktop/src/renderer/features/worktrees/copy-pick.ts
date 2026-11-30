import { START_PLACES, type StartPlace } from "#renderer/features/projects/start-place.ts";

export interface CopyPick {
  readonly place: StartPlace;
  readonly base: string | null;
}

export const toCopyPick = (value: unknown): CopyPick | null => {
  if (typeof value !== "object" || value === null) return null;
  const { place: saved, base } = value as Record<string, unknown>;
  const place = START_PLACES.find((each) => each === saved);
  return place ? { place, base: typeof base === "string" ? base : null } : null;
};
