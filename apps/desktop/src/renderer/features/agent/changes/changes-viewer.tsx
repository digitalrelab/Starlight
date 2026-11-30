import { type Chat, type ComparedFile, type Comparison, entryKey, entryName } from "@starlight/client";
import { Button, FloatingBar } from "@starlight/ui";
import { OpenFileActions } from "#renderer/features/agent/open-file-actions.tsx";
import { LineCounts } from "#renderer/features/diffs/line-counts.tsx";
import type { ChatChangesItem, ChatItem } from "#renderer/features/navigation/chat-links.ts";
import { useOnlyRepository } from "#renderer/features/repositories/use-only-repository.ts";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { pagerFor } from "#renderer/features/viewer/pager-for.ts";
import { ViewerFrame } from "#renderer/features/viewer/viewer-frame.tsx";
import { baseLabel } from "./base-label.ts";
import { ChangedFiles } from "./changed-files.tsx";
import { FileChanges } from "./file-changes.tsx";
import { useComparison } from "./use-comparison.ts";
import { useShownFile } from "./use-shown-file.ts";

const emptyReason = (comparison: Comparison | null) => {
  if (!comparison) return "Can’t find this repository";
  return comparison._tag === "Failed" ? comparison.message : "No changes";
};

const Empty = ({ comparison }: { readonly comparison: Comparison | null | undefined }) =>
  comparison === undefined ? null : <Notice kind="other">{emptyReason(comparison)}</Notice>;

interface Props {
  readonly chat: Chat;
  readonly item: ChatChangesItem;
  readonly onShow: (item: ChatItem) => void;
  readonly onClose: () => void;
}

export const ChangesViewer = ({ chat, item, onShow, onClose }: Props) => {
  const { projectId, workingProjectId, title } = chat;
  const comparedProjectId = workingProjectId ?? projectId;
  const { data: repository } = useOnlyRepository(comparedProjectId);
  const missing = workingProjectId === null || repository === null;
  const directory = missing ? null : (repository?.folder ?? null);
  const latest = useComparison(comparedProjectId, directory);
  const comparison = missing ? null : latest;
  const ready = comparison?._tag === "Ready" ? comparison : null;
  const { shown, outdated, refresh } = useShownFile(ready, item.ref);

  const files = ready?.files ?? [];
  const shownKey = shown && entryKey(shown.file.ref);
  const index = files.findIndex(({ ref }) => entryKey(ref) === shownKey);
  const next = index < 0 ? undefined : files[index + 1];
  const show = ({ ref }: ComparedFile) => onShow({ _tag: "Changes", ref });
  const refreshFile = () => {
    refresh();
    if (index < 0) onShow({ _tag: "Changes", ref: null });
  };

  return (
    <ViewerFrame
      backTo={title}
      title={
        shown ? (
          <>
            <span className="truncate">{entryName(shown.file.ref)}</span>
            {shown.file.lineTotals ? <LineCounts {...shown.file.lineTotals} /> : null}
            {ready?.total === 1 ? (
              <span className="truncate text-sm font-normal text-subtle">{baseLabel(ready.base)}</span>
            ) : null}
          </>
        ) : (
          "Changes"
        )
      }
      actions={shown ? <OpenFileActions file={shown.file.ref} onShow={onShow} /> : null}
      pager={pagerFor(files, index, show)}
      aside={
        ready && ready.total > 1 ? <ChangedFiles comparison={ready} index={index} onOpen={show} /> : null
      }
      onClose={onClose}
    >
      {shown && directory ? (
        <FileChanges
          key={shownKey}
          projectId={comparedProjectId}
          directory={directory}
          shown={shown}
          next={ready && next ? { file: next, from: ready.from } : null}
        />
      ) : (
        <Empty comparison={comparison} />
      )}
      <div role="status" className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
        {outdated ? (
          <FloatingBar className="pointer-events-auto static pl-3">
            <span>This file changed</span>
            <Button intent="secondary" onClick={refreshFile}>
              Refresh
            </Button>
          </FloatingBar>
        ) : null}
      </div>
    </ViewerFrame>
  );
};
