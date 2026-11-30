import { Collapsible, Details, PanelCard, PanelCardContent, ScrollArea } from "@starlight/ui";
import type { ReactNode } from "react";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";

const detailsPanel = definePanel("inspector.details");

interface Props {
  readonly children: ReactNode;
}

export const InspectorCards = ({ children }: Props) => (
  <ScrollArea className="[container-type:inline-size]">
    <div className="flex flex-col gap-2">{children}</div>
  </ScrollArea>
);

interface RevealProps extends Props {
  readonly open: boolean;
}

export const CardReveal = ({ open, children }: RevealProps) => (
  <Collapsible.Root open={open} className="contents">
    <Collapsible.Panel className="-mt-2">
      <div inert={!open} className="pt-2">
        {children}
      </div>
    </Collapsible.Panel>
  </Collapsible.Root>
);

export const DetailsCard = ({ children }: Props) => (
  <PanelCard title="Details" {...usePanel(detailsPanel)}>
    <PanelCardContent>
      <Details.Root>{children}</Details.Root>
    </PanelCardContent>
  </PanelCard>
);
