import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const STAT_BATCH = 64;

interface DiskFile {
  readonly path: string;
  readonly size: number;
  readonly modifiedAt: number;
}

const statFile = async (path: string): Promise<DiskFile | null> => {
  try {
    const { size, mtimeMs } = await stat(path);
    return { path, size, modifiedAt: mtimeMs };
  } catch {
    return null;
  }
};

export const listFiles = async (directory: string) => {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true }).catch(() => []);
  const paths = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
  const files: Array<DiskFile> = [];
  for (let start = 0; start < paths.length; start += STAT_BATCH) {
    const batch = await Promise.all(paths.slice(start, start + STAT_BATCH).map(statFile));
    files.push(...batch.filter((file) => file !== null));
  }
  return files;
};
