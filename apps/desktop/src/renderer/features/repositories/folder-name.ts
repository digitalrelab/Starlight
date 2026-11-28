import type { EntryRef } from "@starlight/client";

export const folderName = ({ id }: EntryRef) => id.split(/[\\/]/).at(-1) || id;
