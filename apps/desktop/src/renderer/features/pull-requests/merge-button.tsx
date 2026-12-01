import type { MergeChoice, MergeMethod } from "@starlight/client";
import {
  Button,
  buttonStyle,
  type LingeringPopup,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
} from "@starlight/ui";
import { type RefObject, useId, useRef, useState } from "react";
import { NOTICE_LOOKS } from "./pull-request-looks.ts";
import type { ShownPullRequest } from "./shown-pull-request.ts";

const METHODS: Readonly<Record<MergeMethod, string>> = {
  squash: "Squash",
  merge: "Merge commit",
  rebase: "Rebase",
};

const ROW_BUTTON = buttonStyle(
  "success",
  "absolute top-1 right-1 h-control-sm w-14 justify-center rounded-sm px-0 text-sm data-[disabled]:bg-transparent data-[disabled]:opacity-100",
);

export const MergeQueueLink = ({ pullRequest }: { readonly pullRequest: ShownPullRequest }) => (
  <a
    href={pullRequest.url}
    target="_blank"
    rel="noreferrer"
    aria-label={`Merge #${pullRequest.number} on GitHub`}
    className={ROW_BUTTON}
  >
    Merge
  </a>
);

interface Reviewed {
  readonly pullRequest: ShownPullRequest;
  readonly methods: ReadonlyArray<MergeMethod>;
  readonly method: MergeMethod;
}

interface Props {
  readonly pullRequest: ShownPullRequest;
  readonly methods: ReadonlyArray<MergeMethod>;
  readonly merging: boolean;
  readonly popup: LingeringPopup;
  readonly row: RefObject<HTMLElement | null>;
  readonly onMerge: (choice: MergeChoice) => void;
}

export const MergeButton = ({ pullRequest, methods, merging, popup, row, onMerge }: Props) => {
  const { number } = pullRequest;
  const [reviewed, setReviewed] = useState<Reviewed | null>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const dismissed = useRef(false);
  const titleId = useId();

  const changeOpen = (next: boolean) => {
    if (next) {
      const [method] = methods;
      if (!method) return;
      setReviewed({ pullRequest, methods, method });
    }
    dismissed.current = !next;
    popup.onOpenChange(next);
  };

  const confirmMerge = ({ pullRequest: { number, target, head }, method }: Reviewed) => {
    popup.onOpenChange(false);
    onMerge({ number, target, head, method });
  };

  return (
    <Popover {...popup} onOpenChange={changeOpen}>
      <PopoverTrigger
        disabled={merging}
        aria-label={merging ? `Merging #${number}` : `Merge #${number}`}
        className={ROW_BUTTON}
      >
        {merging ? <span className={NOTICE_LOOKS.merging.color}>{NOTICE_LOOKS.merging.text}</span> : "Merge"}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-labelledby={titleId}
        initialFocus={confirm}
        finalFocus={() => (dismissed.current ? true : row.current)}
        className="w-68 gap-3"
      >
        {reviewed ? (
          <>
            <div className="flex flex-col gap-0.5">
              <h2 id={titleId} className="font-medium wrap-anywhere">
                Merge #{number} into {reviewed.pullRequest.target}?
              </h2>
              <p className="line-clamp-2 text-sm wrap-anywhere text-subtle">{reviewed.pullRequest.title}</p>
            </div>
            <div className="flex items-center justify-between gap-2">
              {reviewed.methods.length > 1 ? (
                <Select.Root
                  value={reviewed.method}
                  onValueChange={(method) => setReviewed({ ...reviewed, method })}
                >
                  <Select.Trigger render={<Button intent="secondary" aria-label="Merge method" />}>
                    {METHODS[reviewed.method]}
                  </Select.Trigger>
                  <Select.Popup>
                    {reviewed.methods.map((method) => (
                      <Select.Item key={method} value={method}>
                        {METHODS[method]}
                      </Select.Item>
                    ))}
                  </Select.Popup>
                </Select.Root>
              ) : (
                <span className="text-sm text-subtle">{METHODS[reviewed.method]}</span>
              )}
              <Button ref={confirm} intent="success" onClick={() => confirmMerge(reviewed)}>
                Merge
              </Button>
            </div>
          </>
        ) : null}
      </PopoverContent>
    </Popover>
  );
};
