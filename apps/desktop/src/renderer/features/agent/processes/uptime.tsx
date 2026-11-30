import { formatSpan, MINUTE_MS } from "#renderer/lib/format.ts";
import { useNow } from "#renderer/lib/use-now.ts";

export const Uptime = ({ since }: { readonly since: number }) => formatSpan(useNow(MINUTE_MS) - since);
