import { existsSync } from "node:fs";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { safeStorage } from "electron";
import { appData } from "./app-data.ts";

export const readLogin = async () => {
  const { login } = appData();
  if (!existsSync(login)) return null;
  const { result } = await safeStorage.decryptStringAsync(await readFile(login));
  return result;
};

export const deleteLogin = () => rm(appData().login, { force: true });

export const saveLogin = async (value: string) => {
  const { login } = appData();
  const temporary = `${login}.new`;
  try {
    await writeFile(temporary, await safeStorage.encryptStringAsync(value), { mode: 0o600 });
    await rename(temporary, login);
  } catch (error) {
    await deleteLogin();
    throw error;
  }
};
