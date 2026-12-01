import { ScrollArea } from "@starlight/ui";
import type { ReactNode } from "react";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";

export const SettingsContent = ({ children }: { readonly children: ReactNode }) => (
  <ScrollArea className="flex-1" contentClassName="mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 py-8">
    {children}
  </ScrollArea>
);

interface Props {
  readonly title: string;
  readonly titleActions?: ReactNode;
  readonly actions?: ReactNode;
  readonly children: ReactNode;
}

export const SettingsPage = ({ title, titleActions, actions, children }: Props) => (
  <>
    <PageHeader actions={actions}>
      <span className="flex items-center gap-1">
        <span className="font-medium">{title}</span>
        {titleActions}
      </span>
    </PageHeader>
    <SettingsContent>{children}</SettingsContent>
  </>
);
