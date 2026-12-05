import type { UpdateChanges } from "@starlight/client";
import { Markdown } from "@starlight/markdown";
import { Collapsible, StatusPill } from "@starlight/ui";
import { formatList, formatNumber, formatVersion } from "#renderer/lib/format.ts";

const SUMMARY_LIMIT = 3;

interface Group {
  readonly changes: ReadonlyArray<string>;
  readonly one: string;
  readonly other: string;
}

const groupsOf = ({ features, fixes, improvements }: UpdateChanges): ReadonlyArray<Group> =>
  [
    { changes: features, one: "feature", other: "features" },
    { changes: fixes, one: "fix", other: "fixes" },
    { changes: improvements, one: "performance improvement", other: "performance improvements" },
  ].filter(({ changes }) => changes.length > 0);

const countOf = ({ changes, one, other }: Group) =>
  `${formatNumber(changes.length)} ${changes.length === 1 ? one : other}`;

const ChangeList = ({ changes }: { readonly changes: ReadonlyArray<string> }) => (
  <Markdown value={changes.map((change) => `- ${change}`).join("\n")} />
);

interface WhatsNewProps {
  readonly version: string;
  readonly changes: UpdateChanges;
  readonly isInstalled?: boolean;
}

const Header = ({ version, changes: { versions }, isInstalled = false }: WhatsNewProps) => {
  const oldest = versions.length > 1 ? versions.at(-1) : undefined;
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-medium">Starlight {formatVersion(version)}</h2>
        {oldest ? (
          <p className="text-sm text-subtle">
            Includes {formatVersion(oldest)} – {formatVersion(version)}
          </p>
        ) : null}
      </div>
      <StatusPill tone={isInstalled ? "success" : "brand"}>
        {isInstalled ? "Installed" : "Available"}
      </StatusPill>
    </header>
  );
};

export const WhatsNew = (props: WhatsNewProps) => {
  const [first, ...rest] = groupsOf(props.changes);
  return (
    <section className="flex flex-col gap-3">
      <Header {...props} />
      {first ? <ChangeList changes={first.changes} /> : null}
      {rest.length > 0 ? (
        <div className="flex flex-col gap-1">
          {rest.map((group) => (
            <Collapsible.Root key={group.one}>
              <Collapsible.Summary className="-ml-2">{countOf(group)}</Collapsible.Summary>
              <Collapsible.Panel>
                <div className="pt-1.5">
                  <ChangeList changes={group.changes} />
                </div>
              </Collapsible.Panel>
            </Collapsible.Root>
          ))}
        </div>
      ) : null}
    </section>
  );
};

export const WhatsNewSummary = (props: WhatsNewProps) => {
  const [first, ...rest] = groupsOf(props.changes);
  const overflow = first ? first.changes.slice(SUMMARY_LIMIT) : [];
  const remaining =
    first && overflow.length > 0
      ? [{ changes: overflow, one: `more ${first.one}`, other: `more ${first.other}` }, ...rest]
      : rest;
  return (
    <section className="flex flex-col gap-3">
      <Header {...props} />
      {first ? <ChangeList changes={first.changes.slice(0, SUMMARY_LIMIT)} /> : null}
      {remaining.length > 0 ? (
        <p className="text-sm text-subtle">Plus {formatList(remaining.map(countOf))}</p>
      ) : null}
    </section>
  );
};
