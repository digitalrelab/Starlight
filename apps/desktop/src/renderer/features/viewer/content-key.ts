import { type Entry, entryKey } from "@starlight/client";
import { splitName } from "#renderer/features/files/entry-name.tsx";

export const contentKey = ({ fileId, ref, name }: Entry) =>
  `${fileId ?? entryKey(ref)}${splitName(name).extension.toLowerCase()}`;
