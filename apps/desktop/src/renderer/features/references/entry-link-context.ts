import type { LocatedEntry } from "@starlight/client";
import type { LinkOptions } from "@tanstack/react-router";
import { createContext } from "react";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";

export type EntryLinkOf = (located: LocatedEntry) => LinkOptions | undefined;

export const EntryLinkContext = createContext<EntryLinkOf>(entryLink);
