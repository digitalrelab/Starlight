import type { MergeChoice, MergeMethod, MergeRoute, PullRequestDetails } from "@starlight/client";
import { Button, buttonStyle, Select, Tooltip } from "@starlight/ui";
import { useState } from "react";
import type { ShownPullRequest } from "./shown-pull-request.ts";

const METHODS: Readonly<Record<MergeMethod, string>> = {
  squash: "Squash",
  merge: "Merge commit",
  rebase: "Rebase",
};

interface Props {
  readonly route: MergeRoute;
  readonly reviewed: ShownPullRequest;
  readonly details: PullRequestDetails | undefined;
  readonly onMerge: (choice: MergeChoice) => void;
}

export const MergeControls = ({ route, reviewed, details, onMerge }: Props) => {
  const { number, url } = reviewed;
  const [picked, setPicked] = useState<MergeMethod | null>(null);
  if (route._tag === "Queue") {
    return (
      <a href={url} target="_blank" rel="noreferrer" className={buttonStyle("success", "self-end")}>
        Merge on GitHub
      </a>
    );
  }

  const { methods } = route;
  const method = picked && methods.includes(picked) ? picked : methods[0];
  const label = `Merge into ${details?.target ?? reviewed.target}`;

  return (
    <div className="flex items-center gap-2">
      {methods.length > 1 ? (
        <Select.Root value={method} onValueChange={setPicked}>
          <Select.Trigger
            render={<Button aria-label="Merge method" className="-ml-2.5 shrink-0 text-subtle" />}
          >
            {METHODS[method]}
          </Select.Trigger>
          <Select.Popup>
            {methods.map((each) => (
              <Select.Item key={each} value={each}>
                {METHODS[each]}
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Root>
      ) : null}
      <Tooltip label={label} onlyWhenCutOff>
        <Button
          intent="success"
          disabled={!details}
          className="ml-auto min-w-0"
          onClick={() => {
            if (details) onMerge({ number, target: details.target, head: details.head, method });
          }}
        >
          <span className="truncate">{label}</span>
        </Button>
      </Tooltip>
    </div>
  );
};
