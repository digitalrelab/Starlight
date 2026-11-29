import { EntryId, type EntryRef, linkTargetOf, referenceUrl, relativeUrlOf } from "@starlight/contracts";
import type { SourceDriver } from "./ports.ts";

const SUFFIX = /[?#].*$/s;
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

export const pathKey = ({ source, id }: EntryRef) => JSON.stringify([source, normalized(id)]);

const lineage = (driver: SourceDriver, id: EntryId): ReadonlyArray<EntryId> => {
  const parent = driver.parent(id);
  return parent === id ? [id] : [id, ...lineage(driver, parent)];
};

const follower = (relocations: ReadonlyArray<Relocation>) => {
  const drivers = new Map(relocations.map(({ driver, from }) => [from.source, driver]));
  const steps = Map.groupBy(
    relocations.map((relocation, order) => ({ ...relocation, order })),
    ({ from }) => normalized(from.id),
  );

  const followSince = (start: number, ref: EntryRef): EntryRef => {
    const driver = drivers.get(ref.source);
    if (!driver) return ref;
    const id = normalized(ref.id);
    const stepFrom = (each: EntryId) =>
      steps.get(each)?.find(({ from, order }) => from.source === ref.source && order >= start);
    const [step] = lineage(driver, id)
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

const landmarkOf = ({ driver, from }: Relocation) => {
  const name = driver.relative(driver.parent(from.id), from.id).normalize("NFC");
  return (name.match(VERBATIM) ?? []).reduce(
    (longest, part) => (part.length > longest.length ? part : longest),
    "",
  );
};

const restyled = (url: string, path: string, moved: string) => {
  const lead = path.startsWith("./") && !moved.startsWith(".") ? "./" : "";
  const trail = path.endsWith("/") ? "/" : "";
  return relativeUrlOf(`${lead}${moved}${trail}`) + (SUFFIX.exec(url)?.[0] ?? "");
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

    const follow = (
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
            return follow(link.ref, link.ref.id, (ref) => referenceUrl({ _tag: "Entry", ref }));
          case "Path":
            return follow(
              { ...document, id: driver.resolve(directoryBefore, link.path) },
              driver.resolve(directory, link.path),
              ({ id }) => restyled(url, link.path, driver.relative(directory, id)),
            );
          default:
            return undefined;
        }
      },
    };
  };

  return { now, linksIn };
};
