import {
  Alert02Icon,
  ArrowRight01Icon,
  GitBranchIcon,
  HandIcon,
  PlusMinusSquare01Icon,
} from "@hugeicons-pro/core-stroke-rounded";
import type { GitSetting, ProjectRepository, Repository } from "@starlight/client";
import {
  Button,
  Icon,
  type IconProps,
  Popover,
  PopoverContent,
  PopoverTrigger,
  useLingeringPopup,
} from "@starlight/ui";
import type { ReactNode } from "react";
import { formatCount } from "#renderer/lib/format.ts";
import { headLabel } from "./head-label.ts";
import { ReviewSettings } from "./review-settings.tsx";
import { useRepository } from "./use-repository.ts";

interface ReviewButtonProps {
  readonly repository: ProjectRepository;
  readonly settings: ReadonlyArray<GitSetting> | null;
}

const ReviewButton = ({ repository, settings }: ReviewButtonProps) => {
  const { shown, popup } = useLingeringPopup(settings !== null);
  if (!shown) return null;

  const label = `Review ${repository.name}’s settings`;
  return (
    <Popover {...popup}>
      <PopoverTrigger
        render={
          <Button intent="secondary" aria-label={label} className="shrink-0">
            Review
          </Button>
        }
      />
      <PopoverContent align="end" aria-label={label} className="w-80 gap-3">
        {settings ? (
          <ReviewSettings
            repository={repository}
            settings={settings}
            onCancel={() => popup.onOpenChange(false)}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  );
};

interface RowProps {
  readonly icon: IconProps["icon"];
  readonly tone?: string;
  readonly title?: string | undefined;
  readonly children: ReactNode;
}

const Row = ({ icon, tone = "text-subtle", title, children }: RowProps) => (
  <div title={title} className="flex min-h-8 items-center gap-2 px-1.5">
    <Icon icon={icon} className={tone} />
    {children}
  </div>
);

interface StatusProps {
  readonly found: Repository | null | undefined;
  readonly onOpenChanges: () => void;
}

const Status = ({ found, onOpenChanges }: StatusProps) => {
  if (found === null) return <Row icon={Alert02Icon}>Can’t find this repository</Row>;
  if (found === undefined || found.status._tag === "Checking")
    return (
      <Row icon={PlusMinusSquare01Icon}>
        <span className="text-subtle">Checking for changes…</span>
      </Row>
    );
  const { status, limitedTo } = found;
  const scope = limitedTo === null ? undefined : `Only changes in ${limitedTo}`;
  switch (status._tag) {
    case "Blocked":
      return (
        <Row icon={HandIcon} tone="text-warning">
          <span className="text-warning">Needs your OK</span>
        </Row>
      );
    case "Failed":
      return (
        <Row icon={Alert02Icon} tone="text-danger">
          <span className="min-w-0 wrap-anywhere text-danger">{status.message}</span>
        </Row>
      );
    case "Checked":
      return status.total === 0 ? (
        <Row icon={PlusMinusSquare01Icon} title={scope}>
          <span className="text-subtle">No changes</span>
        </Row>
      ) : (
        <button
          type="button"
          className="w-full rounded-md text-left tabular-nums focus-ring highlighted:bg-neutral-subtle-hovered"
          onClick={onOpenChanges}
        >
          {status.conflicts > 0 ? (
            <Row icon={Alert02Icon} tone="text-warning" title={scope}>
              <span className="text-warning">{formatCount(status.conflicts, "conflict")}</span>
              <span className="text-subtle">of {formatCount(status.total, "change")}</span>
              <Icon icon={ArrowRight01Icon} className="ml-auto text-subtle" />
            </Row>
          ) : (
            <Row icon={PlusMinusSquare01Icon} title={scope}>
              {formatCount(status.total, "change")}
              <Icon icon={ArrowRight01Icon} className="ml-auto text-subtle" />
            </Row>
          )}
        </button>
      );
  }
};

interface Props {
  readonly projectId: string;
  readonly repository: ProjectRepository;
  readonly onOpenChanges: () => void;
}

export const RepositorySummary = ({ projectId, repository, onOpenChanges }: Props) => {
  const current = useRepository(projectId, repository.folder);
  const found = current && current.id !== repository.id ? null : current;
  const head = found && headLabel(found);

  return (
    <div className="px-1.5 pb-1.5">
      {head ? (
        <Row icon={GitBranchIcon} title={head}>
          <span className="min-w-0 truncate">{head}</span>
        </Row>
      ) : null}
      <div className="flex items-center">
        <div className="min-w-0 flex-1">
          <Status found={found} onOpenChanges={onOpenChanges} />
        </div>
        <ReviewButton
          repository={repository}
          settings={found?.status._tag === "Blocked" ? found.status.settings : null}
        />
      </div>
    </div>
  );
};
