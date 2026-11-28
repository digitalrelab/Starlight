import type { Tally } from "@starlight/ui";
import { type EventBus, FindState } from "pdfjs-dist/web/pdf_viewer.mjs";

interface MatchesCount {
  readonly matchesCount: Tally;
}

interface FindProgress extends MatchesCount {
  readonly state: number;
}

export const createFind = (events: EventBus, onTally: (tally: Tally | undefined) => void) => {
  let query = "";

  const search = (options: { readonly type?: "again"; readonly findPrevious?: boolean } = {}) =>
    events.dispatch("find", { query, highlightAll: true, ...options });

  const report = ({ matchesCount: { total, current } }: MatchesCount) =>
    onTally(total > 0 ? { total, current } : undefined);

  events.on("updatefindmatchescount", report);
  events.on("updatefindcontrolstate", (progress: FindProgress) => {
    if (progress.state === FindState.NOT_FOUND) onTally({ total: 0 });
    else if (progress.state !== FindState.PENDING) report(progress);
  });
  events.on("pagesinit", () => {
    if (query !== "") search();
  });

  return {
    find: (text: string) => {
      query = text;
      onTally(undefined);
      search();
    },
    step: (direction: 1 | -1) => {
      if (query !== "") search({ type: "again", findPrevious: direction === -1 });
    },
    close: () => {
      query = "";
      events.dispatch("findbarclose", {});
    },
  };
};
