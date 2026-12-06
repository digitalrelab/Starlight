import { type FolderPlace, localRef } from "@starlight/client";
import {
  ComputerIcon,
  DocumentIcon,
  EllipsisIcon,
  FolderDownloadIcon,
  FolderIcon,
  Icon,
  type IconProps,
} from "@starlight/icons";
import { Card } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { type ReactNode, useRef } from "react";
import { Location } from "#renderer/features/files/location.tsx";
import { SettingsButton } from "#renderer/features/shell/settings-button.tsx";
import { UpdateButton } from "#renderer/features/updates/update-button.tsx";
import { pathOf } from "#renderer/lib/bridge.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { dropTargetStyle } from "#renderer/lib/drop-target.ts";
import { useFileDrop } from "#renderer/lib/file-drop.tsx";
import logo from "#build/icon.svg?url";
import { useOpenFolder } from "#renderer/features/projects/use-open-folder.ts";

const PLACE_ICONS: Record<FolderPlace, IconProps["icon"]> = {
  desktop: ComputerIcon,
  documents: DocumentIcon,
  downloads: FolderDownloadIcon,
  code: FolderIcon,
};

const row =
  "flex h-9 w-full items-center gap-3 rounded-md px-2.5 text-left outline-none highlighted:wash-neutral-subtle-hovered focus-visible:ring-2 focus-visible:ring-selected focus-visible:ring-inset disabled:opacity-60";

interface RowProps {
  readonly icon: IconProps["icon"];
  readonly disabled: boolean;
  readonly onClick: () => void;
  readonly children: ReactNode;
}

const Row = ({ icon, disabled, onClick, children }: RowProps) => (
  <button type="button" className={row} disabled={disabled} onClick={onClick}>
    <Icon icon={icon} className="text-subtle" />
    {children}
  </button>
);

export const Welcome = () => {
  const { queries } = useStarlight();
  const { data: folders } = useSuspenseQuery(queries.suggestedFolders());
  const { apply: open, choose, pending } = useOpenFolder();
  const main = useRef<HTMLElement>(null);

  useFileDrop(main, ([file]) => {
    const path = file ? pathOf(file) : "";
    if (path) open(localRef(path));
  });

  return (
    <main ref={main} className={`group relative flex h-full flex-col ${dropTargetStyle}`}>
      <div className="h-titlebar shrink-0 app-drag" />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 overflow-y-auto px-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <img src={logo} alt="" className="mb-2 size-28" />
          <h1 className="text-3xl font-medium">Welcome to Starlight</h1>
          <p className="text-subtle">Pick a folder to start.</p>
        </div>
        <Card className="flex w-full max-w-sm flex-col p-1">
          {folders.map(({ ref, name, place }) => (
            <Row key={ref.id} icon={PLACE_ICONS[place]} disabled={pending} onClick={() => open(ref)}>
              <span className="shrink-0 truncate">{name}</span>
              {place === "code" ? (
                <span className="ml-auto min-w-0 pl-4">
                  <Location path={ref.id} />
                </span>
              ) : null}
            </Row>
          ))}
          {folders.length > 0 ? <div className="mx-2.5 my-1 border-t border-default" /> : null}
          <Row icon={EllipsisIcon} disabled={pending} onClick={choose}>
            <span className="text-subtle">Choose another folder…</span>
          </Row>
        </Card>
      </div>
      <footer className="flex shrink-0 items-center px-2 pb-2">
        <SettingsButton />
        <UpdateButton className="ml-auto" />
      </footer>
      <div className="pointer-events-none absolute inset-0 hidden items-center justify-center bg-surface/80 font-medium text-selected group-data-drop-over:flex">
        Drop to open this folder
      </div>
    </main>
  );
};
