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

interface Link {
  readonly before: EntryRef;
  readonly urlTo: (target: EntryRef) => string | undefined;
}

export interface MovedLink extends Link {
  readonly after: EntryRef;
}

const normalized = (id: EntryId) => EntryId.make(id.normalize("NFC"));

const isSame = (a: EntryId, b: EntryId) => normalized(a) === normalized(b);

const rebase = (driver: SourceDriver, ref: EntryRef, from: EntryRef, to: EntryRef): EntryRef => {
  const [root, id] = [normalized(from.id), normalized(ref.id)];
  return ref.source === from.source && driver.contains(root, id)
    ? { source: to.source, id: driver.resolve(to.id, driver.relative(root, id)) }
    : ref;
};

const landmarkOf = ({ driver, from }: Relocation) => {
  const name = driver.relative(driver.parent(from.id), from.id).normalize("NFC");
  return (name.match(VERBATIM) ?? []).reduce(
    (longest, part) => (part.length > longest.length ? part : longest),
    "",
  );
};

const unlessAt =
  (current: EntryId, urlTo: (target: EntryRef) => string) =>
  (target: EntryRef): string | undefined =>
    isSame(target.id, current) ? undefined : urlTo(target);

const restyled = (url: string, path: string, moved: string) => {
  const lead = path.startsWith("./") && !moved.startsWith(".") ? "./" : "";
  const trail = path.endsWith("/") ? "/" : "";
  return relativeUrlOf(`${lead}${moved}${trail}`) + (SUFFIX.exec(url)?.[0] ?? "");
};

export const trackRelocations = (relocations: ReadonlyArray<Relocation>) => {
  const landmarks = relocations.map(landmarkOf);

  const now = (ref: EntryRef) =>
    relocations.reduce((at, { driver, from, to }) => rebase(driver, at, from, to), ref);

  const before = (ref: EntryRef) =>
    relocations.reduceRight((at, { driver, from, to }) => rebase(driver, at, to, from), ref);

  const mayChange = (driver: SourceDriver, document: EntryRef, text: string) => {
    const directory = driver.parent(document.id);
    const directoryBefore = driver.parent(before(document).id);
    const staysInDirectory = isSame(now({ ...document, id: directoryBefore }).id, directory);
    return (
      !staysInDirectory ||
      landmarks.some((landmark) => text.includes(landmark)) ||
      (!isSame(directoryBefore, directory) && UPWARD.test(text))
    );
  };

  const linkOf = (driver: SourceDriver, document: EntryRef, url: string): Link | undefined => {
    const link = linkTargetOf(url);
    switch (link?._tag) {
      case "Entry":
        return {
          before: link.ref,
          urlTo: unlessAt(link.ref.id, (ref) => referenceUrl({ _tag: "Entry", ref })),
        };
      case "Path": {
        const directory = driver.parent(document.id);
        const directoryBefore = driver.parent(before(document).id);
        return {
          before: { ...document, id: driver.resolve(directoryBefore, link.path) },
          urlTo: unlessAt(driver.resolve(directory, link.path), ({ id }) =>
            restyled(url, link.path, driver.relative(directory, id)),
          ),
        };
      }
      default:
        return undefined;
    }
  };

  return {
    now,
    mayChange,
    movedLink: (driver: SourceDriver, document: EntryRef, url: string): MovedLink | undefined => {
      const link = linkOf(driver, document, url);
      if (!link) return undefined;
      const after = now(link.before);
      return link.urlTo(after) === undefined ? undefined : { ...link, after };
    },
  };
};
