import {
  EntryId,
  entryName,
  type EntryRef,
  linkTargetOf,
  referenceUrl,
  relativeUrlOf,
} from "@starlight/contracts";
import type { SourceDriver } from "./ports.ts";

const UPWARD = /(?:\\?\.|%2e){2}/i;
const VERBATIM = /[a-z\d]+/gi;

export interface Relocation {
  readonly driver: SourceDriver;
  readonly from: EntryRef;
  readonly to: EntryRef;
}

export interface MovedLink {
  readonly from: EntryRef;
  readonly to: EntryRef;
  readonly urlTo: (target: EntryRef) => string | undefined;
}

const normalized = (id: EntryId) => EntryId.make(id.normalize("NFC"));

const isSame = (a: EntryId, b: EntryId) => normalized(a) === normalized(b);

const lineage = (driver: SourceDriver, id: EntryId, longest: number) => {
  const ids: Array<EntryId> = [];
  for (let at = id; ;) {
    if (at.length <= longest) ids.push(at);
    const parent = driver.parent(at);
    if (parent === at) return ids;
    at = parent;
  }
};

const follower = (relocations: ReadonlyArray<Relocation>) => {
  const drivers = new Map(relocations.map(({ driver, from }) => [from.source, driver]));
  const steps = Map.groupBy(
    relocations.map((relocation, order) => ({ ...relocation, order })),
    ({ from }) => normalized(from.id),
  );
  const longest = [...steps.keys()].reduce((length, id) => Math.max(length, id.length), 0);

  const followSince = (start: number, ref: EntryRef): EntryRef => {
    const driver = drivers.get(ref.source);
    if (!driver) return ref;
    const id = normalized(ref.id);
    const stepFrom = (each: EntryId) =>
      steps.get(each)?.find(({ from, order }) => from.source === ref.source && order >= start);
    const [step] = lineage(driver, id, longest)
      .flatMap((each) => stepFrom(each) ?? [])
      .sort((a, b) => a.order - b.order);
    if (!step) return ref;
    return followSince(step.order + 1, {
      source: step.to.source,
      id: driver.resolve(step.to.id, driver.relative(normalized(step.from.id), id)),
    });
  };

  return (ref: EntryRef) => followSince(0, ref);
};

const landmarkOf = ({ from }: Relocation) => {
  const name = entryName(from).normalize("NFC");
  return (name.match(VERBATIM) ?? []).reduce(
    (longest, part) => (part.length > longest.length ? part : longest),
    "",
  );
};

const restyled = (path: string, moved: string) => {
  const lead = path.startsWith("./") && !moved.startsWith(".") ? "./" : "";
  const trail = path.endsWith("/") ? "/" : "";
  return relativeUrlOf(`${lead}${moved}${trail}`);
};

export const trackRelocations = (relocations: ReadonlyArray<Relocation>) => {
  const landmarks = relocations.map(landmarkOf);
  const now = follower(relocations);
  const before = follower(
    relocations.map(({ driver, from, to }) => ({ driver, from: to, to: from })).reverse(),
  );

  const linksIn = (driver: SourceDriver, document: EntryRef) => {
    const directory = driver.parent(document.id);
    const directoryBefore = driver.parent(before(document).id);
    const staysInDirectory = isSame(now({ ...document, id: directoryBefore }).id, directory);
    const mayLinkUpward = !isSame(directoryBefore, directory);

    const movedLink = (
      from: EntryRef,
      current: EntryId,
      urlOf: (target: EntryRef) => string,
    ): MovedLink | undefined => {
      const to = now(from);
      return isSame(to.id, current)
        ? undefined
        : { from, to, urlTo: (target) => (isSame(target.id, current) ? undefined : urlOf(target)) };
    };

    return {
      mayChange: (text: string) =>
        !staysInDirectory ||
        landmarks.some((landmark) => text.includes(landmark)) ||
        (mayLinkUpward && UPWARD.test(text)),
      moved: (url: string) => {
        const link = linkTargetOf(url);
        switch (link?._tag) {
          case "Entry":
            return movedLink(link.ref, link.ref.id, (ref) => referenceUrl({ _tag: "Entry", ref }));
          case "Path":
            return movedLink(
              { ...document, id: driver.resolve(directoryBefore, link.path) },
              driver.resolve(directory, link.path),
              ({ id }) => restyled(link.path, driver.relative(directory, id)),
            );
          default:
            return undefined;
        }
      },
    };
  };

  return { now, linksIn };
};
