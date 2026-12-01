import type { RenderLink } from "@starlight/markdown";
import { createContext } from "react";
import { renderReference } from "#renderer/features/references/reference-link.tsx";
import type { Subagent } from "./subagents.ts";

interface Value {
  readonly subagents: ReadonlyArray<Subagent>;
  readonly renderLink: RenderLink;
  readonly viewport: Element | null;
}

export const ChatSubagents = createContext<Value>({
  subagents: [],
  renderLink: renderReference,
  viewport: null,
});
