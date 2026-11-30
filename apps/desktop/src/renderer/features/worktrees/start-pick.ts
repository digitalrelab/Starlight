import { START_PLACES, type StartPlace } from "#renderer/features/projects/start-place.ts";

export interface StartPick {
  readonly place: StartPlace;
  readonly base: string | null;
}

export const toStartPick = (value: unknown): StartPick | null => {
  if (typeof value !== "object" || value === null) return null;
  const { place: saved, base } = value as Record<string, unknown>;
  const place = START_PLACES.find((each) => each === saved);
  return place ? { place, base: typeof base === "string" ? base : null } : null;
};
