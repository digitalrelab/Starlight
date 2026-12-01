import {
  type EntryRef,
  type EntryTarget,
  entryTargetOf,
  type ProjectId,
  referenceUrl,
  relativeUrlOf,
} from "@starlight/contracts";
import { destinationsIn, replaceDestinations } from "@starlight/markdown-syntax";
import { Effect, Option } from "effect";
import type { LocatedDirectory, Projects } from "./projects.ts";

export const urlFrom = ({ driver, directory }: LocatedDirectory, ref: EntryRef) =>
  ref.source === directory.source
    ? relativeUrlOf(driver.relative(directory.id, ref.id))
    : referenceUrl({ _tag: "Entry", ref });

export const findPathIn = (projects: Projects["Service"], projectId: ProjectId) => (target: EntryTarget) =>
  target._tag === "Path" ? Effect.option(projects.resolvePath(projectId, target.path)) : Effect.succeedNone;

export const relocateLinks = <E, R>(
  text: string,
  destination: LocatedDirectory,
  find: (target: EntryTarget, url: string) => Effect.Effect<Option.Option<EntryRef>, E, R>,
) =>
  Effect.forEach(destinationsIn(text), (link) => {
    const target = entryTargetOf(link.url);
    return target
      ? Effect.map(
          find(target, link.url),
          Option.map((ref) => ({ ...link, url: urlFrom(destination, ref) })),
        )
      : Effect.succeedNone;
  }).pipe(Effect.map((replacements) => replaceDestinations(text, replacements.flatMap(Option.toArray))));
