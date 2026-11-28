import { createContext, type ReactNode, useContext, useState } from "react";
import { createPortal } from "react-dom";

interface Slots {
  readonly title: HTMLElement | null;
  readonly actions: HTMLElement | null;
}

const PageHeaderSlots = createContext<Slots>({ title: null, actions: null });

const portal = (content: ReactNode, slot: HTMLElement | null) =>
  content && slot ? createPortal(content, slot) : null;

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
      <PageHeaderSlots value={{ title, actions }}>{children}</PageHeaderSlots>
    </>
  );
};

interface Props {
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
}

export const PageHeader = ({ children, actions }: Props) => {
  const slots = useContext(PageHeaderSlots);
  return (
    <>
      {portal(children, slots.title)}
      {portal(actions, slots.actions)}
    </>
  );
};
