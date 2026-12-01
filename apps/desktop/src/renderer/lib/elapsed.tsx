import { formatDuration, SECOND_MS } from "./format.ts";
import { useNow } from "./use-now.ts";

export const Elapsed = ({ since }: { readonly since: number }) => formatDuration(useNow(SECOND_MS) - since);
