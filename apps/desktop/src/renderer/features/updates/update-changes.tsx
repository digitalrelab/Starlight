import type { Update } from "@starlight/client";
import { Markdown } from "@starlight/markdown";
import { Collapsible } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { formatNumber } from "#renderer/lib/format.ts";

const ChangeList = ({ changes }: { readonly changes: ReadonlyArray<string> }) => (
  <Markdown value={changes.map((change) => `- ${change}`).join("\n")} />
);

interface UpdateChangesProps {
  readonly version: string;
  readonly changes: NonNullable<Update["changes"]>;
  readonly featureLimit?: number;
}

export const UpdateChanges = ({
  version,
  changes: { since, features, fixes },
  featureLimit = Infinity,
}: UpdateChangesProps) => (
  <section className="flex flex-col gap-3">
    <header className="flex flex-col gap-0.5">
      <h2 className="font-medium">{since ? `What's new since ${since}` : `What's new in ${version}`}</h2>
      {since ? <p className="text-sm text-subtle">Update to {version}</p> : null}
    </header>
    {features.length > 0 ? (
      <>
        <ChangeList changes={features.slice(0, featureLimit)} />
        {features.length > featureLimit ? (
          <Link to="/settings/updates" className="w-fit text-link hover:underline">
            See all
          </Link>
        ) : null}
        {fixes.length > 0 ? (
          <Collapsible.Root>
            <Collapsible.Trigger className="flex w-fit items-center gap-1 rounded-md text-subtle select-none focus-ring">
              {formatNumber(fixes.length)} {fixes.length === 1 ? "fix" : "fixes"}
              <Collapsible.Indicator />
            </Collapsible.Trigger>
            <Collapsible.Panel>
              <div className="pt-2">
                <ChangeList changes={fixes} />
              </div>
            </Collapsible.Panel>
          </Collapsible.Root>
        ) : null}
      </>
    ) : (
      <ChangeList changes={fixes} />
    )}
  </section>
);
