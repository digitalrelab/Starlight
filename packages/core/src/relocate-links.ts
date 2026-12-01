import {
  type EntryRef,
  type LinkTarget,
  linkTargetOf,
  referenceUrl,
  relativeUrlOf,
} from "@starlight/contracts";
import { destinationsIn, replaceDestinations } from "@starlight/markdown-syntax";
import { Effect, Option } from "effect";
import type { LocatedDirectory } from "./projects.ts";

export const urlFrom = ({ driver, directory }: LocatedDirectory, ref: EntryRef) =>
  ref.source === directory.source
    ? relativeUrlOf(driver.relative(directory.id, ref.id))
    : referenceUrl({ _tag: "Entry", ref });

export const relocateLinks = <E, R>(
  text: string,
  destination: LocatedDirectory,
  find: (target: LinkTarget, url: string) => Effect.Effect<Option.Option<EntryRef>, E, R>,
) =>
  Effect.forEach(destinationsIn(text), (link) => {
    const target = linkTargetOf(link.url);
    return target
      ? Effect.map(
          find(target, link.url),
          Option.map((ref) => ({ ...link, url: urlFrom(destination, ref) })),
        )
      : Effect.succeedNone;
  }).pipe(Effect.map((replacements) => replaceDestinations(text, replacements.flatMap(Option.toArray))));
