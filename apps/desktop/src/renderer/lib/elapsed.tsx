import { formatSpan, MINUTE_MS } from "./format.ts";
import { useNow } from "./use-now.ts";

export const Elapsed = ({ since }: { readonly since: number }) => formatSpan(useNow(MINUTE_MS) - since);
