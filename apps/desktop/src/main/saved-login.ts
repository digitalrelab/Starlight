import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { safeStorage } from "electron";
import { appData } from "./app-data.ts";
import { replaceFile } from "./replace-file.ts";

const OWNER_ONLY = 0o600;

export const readLogin = async (name: string) => {
  const path = appData().login(name);
  if (!existsSync(path)) return null;
  const { result } = await safeStorage.decryptStringAsync(await readFile(path));
  return result;
};

export const deleteLogin = (name: string) => rm(appData().login(name), { force: true });

export const saveLogin = async (name: string, value: string) => {
  try {
    await replaceFile(appData().login(name), await safeStorage.encryptStringAsync(value), OWNER_ONLY);
  } catch (error) {
    await deleteLogin(name);
    throw error;
  }
};
