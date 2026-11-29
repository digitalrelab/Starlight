import { Item } from "@starlight/ui";
import { ReviewSettings } from "#renderer/features/repositories/review-settings.tsx";
import { formatCount } from "#renderer/lib/format.ts";
import type { Workplace } from "./use-workplace.ts";

const uncommittedNotice = (count: number) =>
  `${formatCount(count, "uncommitted change")} won’t be in the separate copy.`;

export const WorkplaceNotice = ({ workplace: { options, separate } }: { readonly workplace: Workplace }) => {
  if (!separate) return null;
  switch (options?._tag) {
    case "Ready":
      return options.uncommitted > 0 ? (
        <p className="text-sm text-subtle">{uncommittedNotice(options.uncommitted)}</p>
      ) : null;
    case "Blocked":
      return (
        <Item.Panel className="flex max-h-80 flex-col gap-3">
          <ReviewSettings repository={options.repository} settings={options.settings} />
        </Item.Panel>
      );
    case "Failed":
      return <p className="text-sm text-danger">{options.message}</p>;
    default:
      return null;
  }
};
