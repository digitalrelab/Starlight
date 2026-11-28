import { Details, PanelCard, ScrollArea } from "@starlight/ui";
import type { ReactNode } from "react";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";

export const CARD_BODY = "px-3 pb-3";

const detailsPanel = definePanel("inspector.details");

interface Props {
  readonly children: ReactNode;
}

export const InspectorCards = ({ children }: Props) => (
  <ScrollArea className="[container-type:inline-size]">
    <div className="flex flex-col gap-2">{children}</div>
  </ScrollArea>
);

export const DetailsCard = ({ children }: Props) => (
  <PanelCard title="Details" {...usePanel(detailsPanel)}>
    <Details.Root className={CARD_BODY}>{children}</Details.Root>
  </PanelCard>
);
