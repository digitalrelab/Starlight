import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { safeStorage } from "electron";
import { appData } from "./app-data.ts";
import { replaceFile } from "./replace-file.ts";

const OWNER_ONLY = 0o600;

export const readLogin = async () => {
  const { login } = appData();
  if (!existsSync(login)) return null;
  const { result } = await safeStorage.decryptStringAsync(await readFile(login));
  return result;
};

export const deleteLogin = () => rm(appData().login, { force: true });

export const saveLogin = async (value: string) => {
  try {
    await replaceFile(appData().login, await safeStorage.encryptStringAsync(value), OWNER_ONLY);
  } catch (error) {
    await deleteLogin();
    throw error;
  }
};
