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
