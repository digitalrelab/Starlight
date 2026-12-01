import type { MergeMethod } from "@starlight/client";
import { Button, Select, Tooltip } from "@starlight/ui";

const METHODS: Readonly<Record<MergeMethod, string>> = {
  squash: "Squash",
  merge: "Merge commit",
  rebase: "Rebase",
};

interface Props {
  readonly methods: readonly [MergeMethod, ...ReadonlyArray<MergeMethod>];
  readonly picked: MergeMethod | null;
  readonly onPick: (method: MergeMethod) => void;
  readonly target: string;
  readonly onMerge: ((method: MergeMethod) => void) | undefined;
}

export const MergeControls = ({ methods, picked, onPick, target, onMerge }: Props) => {
  const method = picked && methods.includes(picked) ? picked : methods[0];
  const label = `Merge into ${target}`;

  return (
    <div className="flex items-center gap-2">
      {methods.length > 1 ? (
        <Select.Root value={method} onValueChange={onPick}>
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
          disabled={!onMerge}
          className="ml-auto min-w-0"
          onClick={() => onMerge?.(method)}
        >
          <span className="truncate">{label}</span>
        </Button>
      </Tooltip>
    </div>
  );
};
