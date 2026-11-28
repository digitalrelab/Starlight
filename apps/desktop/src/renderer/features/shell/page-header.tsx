import { type ReactNode, useState } from "react";
import { defineSlot } from "#renderer/lib/slot.tsx";

const TitleSlot = defineSlot();
const ActionsSlot = defineSlot();

interface HostProps {
  readonly leading: ReactNode;
  readonly children: ReactNode;
}

export const PageHeaderHost = ({ leading, children }: HostProps) => {
  const [title, setTitle] = useState<HTMLElement | null>(null);
  const [actions, setActions] = useState<HTMLElement | null>(null);

  return (
    <>
      <header className="flex h-titlebar shrink-0 items-center gap-3 border-b border-default px-3 app-drag">
        <div className="flex shrink-0 items-center app-no-drag">{leading}</div>
        <div ref={setTitle} className="flex min-w-0 items-center app-no-drag empty:hidden" />
        <div ref={setActions} className="ml-auto flex shrink-0 items-center gap-1 app-no-drag empty:hidden" />
      </header>
      <TitleSlot.Target value={title}>
        <ActionsSlot.Target value={actions}>{children}</ActionsSlot.Target>
      </TitleSlot.Target>
    </>
  );
};

interface Props {
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
}

export const PageHeader = ({ children, actions }: Props) => (
  <>
    <TitleSlot.Fill>{children}</TitleSlot.Fill>
    <ActionsSlot.Fill>{actions}</ActionsSlot.Fill>
  </>
);
