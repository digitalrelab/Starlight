import { homedir } from "node:os";
import { join } from "node:path";

export const HOME_BIN = join(homedir(), ".local/bin");
