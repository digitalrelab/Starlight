import type { Tally } from "@starlight/ui";
import {
  type EventBus,
  FindState,
  PDFFindController,
  type PDFLinkService,
} from "pdfjs-dist/web/pdf_viewer.mjs";

const SEARCH_DELAY_MS = 120;

interface MatchesCount {
  readonly matchesCount: Tally;
}

interface FindProgress extends MatchesCount {
  readonly state: number;
}

export const createFinder = (
  events: EventBus,
  links: PDFLinkService,
  onTally: (tally: Tally | undefined) => void,
) => {
  const controller = new PDFFindController({
    eventBus: events,
    linkService: links,
    delay: SEARCH_DELAY_MS,
  });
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
    controller,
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
