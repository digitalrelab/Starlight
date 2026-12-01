import { isToolUnfinished } from "@starlight/client";
import type { Step } from "./step.ts";
import { useQuiet } from "./use-quiet.ts";

export const useCurrentStep = (steps: ReadonlyArray<Step>): Step | undefined => {
  const last = steps.at(-1);
  const quiet = useQuiet(last);
  const unfinished = steps.filter(isToolUnfinished);
  const running = unfinished.findLast(({ runningSince }) => runningSince !== undefined) ?? unfinished.at(-1);
  return running ?? (quiet ? undefined : last);
};
