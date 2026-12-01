import type { UpdateChanges } from "@starlight/client";
import { Markdown } from "@starlight/markdown";
import { Collapsible } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { renderCopyCode } from "#renderer/lib/copy-code-button.tsx";
import { formatNumber } from "#renderer/lib/format.ts";

const ChangeList = ({ changes }: { readonly changes: ReadonlyArray<string> }) => (
  <Markdown value={changes.map((change) => `- ${change}`).join("\n")} renderCodeAction={renderCopyCode} />
);

interface WhatsNewProps {
  readonly version: string;
  readonly changes: UpdateChanges;
  readonly isInstalled?: boolean;
  readonly featureLimit?: number;
}

export const WhatsNew = ({
  version,
  changes: { since, features, fixes },
  isInstalled = false,
  featureLimit = Infinity,
}: WhatsNewProps) => (
  <section className="flex flex-col gap-3">
    <header className="flex flex-col gap-0.5">
      <h2 className="font-medium">{since ? `What's new since ${since}` : `What's new in ${version}`}</h2>
      {since ? (
        <p className="text-sm text-subtle">
          {isInstalled ? "Updated" : "Update"} to {version}
        </p>
      ) : null}
    </header>
    {features.length > 0 ? (
      <>
        <ChangeList changes={features.slice(0, featureLimit)} />
        {features.length > featureLimit ? (
          <Link to="/settings/updates" className="link w-fit hover:underline">
            See all
          </Link>
        ) : null}
        {fixes.length > 0 ? (
          <Collapsible.Root>
            <Collapsible.Summary className="-ml-2">
              {formatNumber(fixes.length)} {fixes.length === 1 ? "fix" : "fixes"}
            </Collapsible.Summary>
            <Collapsible.Panel>
              <div className="pt-1.5">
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
