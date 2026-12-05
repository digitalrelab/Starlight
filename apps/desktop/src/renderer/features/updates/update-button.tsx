import { RefreshDotIcon } from "@starlight/icons";
import {
  cn,
  CornerDot,
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ProgressRing,
  ScrollArea,
} from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatVersion } from "#renderer/lib/format.ts";
import { UpdateAction } from "./update-action.tsx";
import { updateStatus } from "./update-status.ts";
import { WhatsNewSummary } from "./whats-new.tsx";

export const UpdateButton = ({ className }: { readonly className?: string }) => {
  const { queries } = useStarlight();
  const { data: updater } = useQuery(queries.updater());
  const update = updater?.update;
  if (!update) return null;

  const { tone, label } = updateStatus(updater);

  return (
    <Popover>
      <span className={cn("relative inline-flex", className)}>
        <IconButton
          icon={RefreshDotIcon}
          label={label}
          className={
            tone === "danger" ? "text-danger highlighted:text-danger" : "text-brand highlighted:text-brand"
          }
          render={<PopoverTrigger />}
        />
        {update.status === "downloading" ? (
          <ProgressRing
            value={update.progress}
            label={label}
            className="pointer-events-none absolute inset-0 size-full text-brand"
          />
        ) : null}
        {update.status === "ready" ? <CornerDot className="bg-brand-bold" /> : null}
      </span>
      <PopoverContent
        side="top"
        align="end"
        aria-label={`Starlight ${formatVersion(update.version)}`}
        className="max-h-[min(28rem,var(--available-height))] w-80 gap-3"
      >
        {update.changes ? (
          <ScrollArea className="-mx-3" contentClassName="px-3">
            <WhatsNewSummary version={update.version} changes={update.changes} />
          </ScrollArea>
        ) : null}
        <div className="flex items-center justify-end gap-3">
          {update.failure ? (
            <p className="mr-auto text-sm text-danger">{label}</p>
          ) : update.changes ? (
            <Link to="/settings/updates" className="mr-auto link hover:underline">
              What's new
            </Link>
          ) : null}
          <UpdateAction update={update} />
        </div>
      </PopoverContent>
    </Popover>
  );
};
