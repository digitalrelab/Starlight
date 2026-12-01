import { UnfoldVerticalIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { FreshContextPart } from "@starlight/client";
import { Activity } from "./activity.tsx";
import { ContextMarker } from "./context-marker.tsx";

const LOOK = { icon: UnfoldVerticalIcon, running: "Starting with fresh context…" };

interface Props {
  readonly id: string;
  readonly status: FreshContextPart["status"];
}

export const FreshContext = ({ id, status }: Props) =>
  status === "running" ? (
    <Activity look={LOOK} />
  ) : (
    <ContextMarker id={id} look={LOOK} title="Continued with fresh context">
      You can still see the whole chat. The agent started again with the latest messages and as many of your
      earlier ones as fit, and can look up the rest. This didn’t change your files.
    </ContextMarker>
  );
