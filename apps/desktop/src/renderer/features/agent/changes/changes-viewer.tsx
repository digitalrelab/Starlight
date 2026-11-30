import { type Chat, type Comparison, type EntryRef, entryKey, entryName } from "@starlight/client";
import { Button, FloatingBar } from "@starlight/ui";
import { OpenFileActions } from "#renderer/features/agent/open-file-actions.tsx";
import { LineCounts } from "#renderer/features/diffs/line-counts.tsx";
import type { ChatChangesItem, ChatItem } from "#renderer/features/navigation/chat-links.ts";
import { useOnlyRepository } from "#renderer/features/repositories/use-only-repository.ts";
import { Notice } from "#renderer/features/viewer/media.tsx";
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
  const directory = workingProjectId === null ? null : (repository?.folder ?? null);
  const comparison = useComparison(comparedProjectId, directory);
  const ready = comparison?._tag === "Ready" ? comparison : null;
  const { shown, changed, refresh } = useShownFile(ready, item.ref);

  const files = ready?.files ?? [];
  const shownKey = shown && entryKey(shown.file.ref);
  const index = files.findIndex(({ ref }) => entryKey(ref) === shownKey);
  const previous = files[index - 1];
  const next = index < 0 ? undefined : files[index + 1];
  const show = (ref: EntryRef) => onShow({ _tag: "Changes", ref });
  const unavailable = comparison === null || repository === null || workingProjectId === null;

  return (
    <ViewerFrame
      backTo={title}
      title={
        shown ? (
          <>
            <span className="truncate">{entryName(shown.file.ref)}</span>
            {shown.file.lines ? <LineCounts {...shown.file.lines} /> : null}
            {ready?.total === 1 ? (
              <span className="truncate text-sm font-normal text-subtle">{baseLabel(ready.base)}</span>
            ) : null}
          </>
        ) : (
          "Changes"
        )
      }
      actions={shown ? <OpenFileActions file={shown.file.ref} onShow={onShow} /> : null}
      pager={
        files.length > 1
          ? {
              onPrevious: previous && (() => show(previous.ref)),
              onNext: next && (() => show(next.ref)),
            }
          : null
      }
      aside={
        ready && ready.total > 1 ? (
          <ChangedFiles comparison={ready} index={index} onOpen={({ ref }) => show(ref)} />
        ) : null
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
      ) : null}
      {!shown && (comparison || unavailable) ? (
        <Notice kind="other">{emptyReason(comparison ?? null)}</Notice>
      ) : null}
      <div role="status" className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
        {changed ? (
          <FloatingBar className="pointer-events-auto static pl-3">
            <span>This file changed</span>
            <Button intent="secondary" onClick={refresh}>
              Refresh
            </Button>
          </FloatingBar>
        ) : null}
      </div>
    </ViewerFrame>
  );
};
