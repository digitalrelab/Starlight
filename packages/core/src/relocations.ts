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
  readonly target: EntryRef;
  readonly url: string;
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

  return {
    now,
    mayChange,
    movedLink: (driver: SourceDriver, document: EntryRef, url: string): MovedLink | undefined => {
      const link = linkTargetOf(url);
      switch (link?._tag) {
        case "Entry": {
          const target = now(link.ref);
          return isSame(target.id, link.ref.id)
            ? undefined
            : { target, url: referenceUrl({ _tag: "Entry", ref: target }) };
        }
        case "Path": {
          const directory = driver.parent(document.id);
          const directoryBefore = driver.parent(before(document).id);
          const target = now({ ...document, id: driver.resolve(directoryBefore, link.path) });
          return isSame(target.id, driver.resolve(directory, link.path))
            ? undefined
            : { target, url: restyled(url, link.path, driver.relative(directory, target.id)) };
        }
        default:
          return undefined;
      }
    },
  };
};
