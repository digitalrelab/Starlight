import type { ComparedFile } from "@starlight/contracts";

const RAW = /^:(\d+ \d+ [0-9a-f]+) [0-9a-f]+ ([A-Z])/;
const COUNTS = /^(\d+|-)\t(\d+|-)\t([^]+)$/;

interface TrackedFile extends Pick<ComparedFile, "type" | "lineTotals"> {
  readonly origin: string;
}

const typeOf = (status: string | undefined) => {
  if (status === "A") return "added";
  return status === "D" ? "deleted" : "modified";
};

export const parseSummary = (output: string): ReadonlyMap<string, TrackedFile> => {
  const files = new Map<string, TrackedFile>();
  const records = output.split("\0").values();
  for (const record of records) {
    const raw = RAW.exec(record);
    if (raw) {
      const path = records.next().value;
      const type = typeOf(raw[2]);
      const origin = type === "added" ? "" : `${raw[1]} ${raw[2]}`;
      if (path !== undefined) files.set(path, { type, lineTotals: null, origin });
      continue;
    }
    const [, added, removed, path = ""] = COUNTS.exec(record) ?? [];
    const file = files.get(path);
    if (file && added !== "-") {
      files.set(path, { ...file, lineTotals: { added: Number(added), removed: Number(removed) } });
    }
  }
  return files;
};
