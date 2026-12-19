import { join } from "node:path";

const SYSTEM32 = join(process.env["SystemRoot"] ?? "C:\\Windows", "System32");

export const inSystem32 = (path: string) => join(SYSTEM32, path);
