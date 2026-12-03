import type { EntryRef } from "@starlight/client";
import { ContextMenu } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { linkedEntryAt } from "#renderer/features/references/linked-entries.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { LocatedEntryItems } from "./located-entry-items.tsx";

const LinkedEntryItems = ({ entry }: { readonly entry: EntryRef }) => {
  const { queries } = useStarlight();
  const { data: located } = useQuery(queries.locatedEntry(entry));
  return located ? <LocatedEntryItems located={located} /> : null;
};

export const LinkMenu = ({ children }: { readonly children: ReactNode }) => {
  const [entry, setEntry] = useState<EntryRef | null>(null);
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        render={<div className="contents" />}
        onContextMenu={(event) => {
          const linked = linkedEntryAt(event.target);
          if (linked) setEntry(linked);
          else event.preventBaseUIHandler();
        }}
      >
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Popup>{entry ? <LinkedEntryItems entry={entry} /> : null}</ContextMenu.Popup>
    </ContextMenu.Root>
  );
};
