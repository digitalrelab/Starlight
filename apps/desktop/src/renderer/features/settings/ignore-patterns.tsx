import { DEFAULT_IGNORE_PATTERNS, isIgnorePattern } from "@starlight/client";
import { Button, Collapsible, Item, ScrollArea } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

const linesOf = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");

const DEFAULTS = DEFAULT_IGNORE_PATTERNS.join("\n");

export const IgnorePatterns = () => {
  const { queries, mutations } = useStarlight();
  const { data: saved } = useSuspenseQuery(queries.ignorePatterns());
  const setPatterns = useMutation({
    ...mutations.setIgnorePatterns(),
    meta: { failure: "Couldn’t update what’s excluded from search" },
  });
  const [draft, setDraft] = useState(() => saved.join("\n"));
  const lines = linesOf(draft);
  const invalid = lines.filter((line) => !isIgnorePattern(line));

  const save = (patterns: ReadonlyArray<string>) => {
    if (patterns.join("\n") !== saved.join("\n")) setPatterns.mutate(patterns);
  };

  return (
    <Item.List>
      <Collapsible.Root className="-mx-4">
        <Item.Root
          render={<Collapsible.Trigger />}
          className="w-full cursor-interactive px-4 text-left transition-colors hover:bg-neutral-subtle-hovered focus-visible:ring-inset focus-ring"
        >
          <Item.Content>
            <Item.Title>Excluded from search</Item.Title>
            <Item.Description>Files and folders with these names</Item.Description>
          </Item.Content>
          <span className="flex items-center gap-2 text-subtle tabular-nums">
            {saved.length}
            <Collapsible.Indicator />
          </span>
        </Item.Root>
        <Collapsible.Panel>
          <ScrollArea className="max-h-48 border-y border-default bg-surface-sunken">
            <textarea
              aria-label="Excluded from search"
              value={draft}
              spellCheck={false}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={() => {
                if (invalid.length === 0) save(lines);
              }}
              className="block field-sizing-content w-full resize-none px-4 py-3 font-mono text-sm leading-6 outline-none"
            />
          </ScrollArea>
          <div className="flex h-11 items-center justify-between gap-4 px-4 text-sm">
            {invalid.length > 0 ? (
              <span className="truncate text-danger">Can’t contain “/”: {invalid.join(", ")}</span>
            ) : (
              <span className="text-subtle">One per line · * and ? match anything</span>
            )}
            <Button
              disabled={lines.join("\n") === DEFAULTS}
              onClick={() => {
                setDraft(DEFAULTS);
                save(DEFAULT_IGNORE_PATTERNS);
              }}
            >
              Restore defaults
            </Button>
          </div>
        </Collapsible.Panel>
      </Collapsible.Root>
    </Item.List>
  );
};
