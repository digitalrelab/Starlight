import { Item } from "@starlight/ui";
import { ReviewSettings } from "#renderer/features/repositories/review-settings.tsx";
import { formatCount } from "#renderer/lib/format.ts";
import type { CopyChoice } from "./use-copy-choice.ts";

export const CopyNotice = ({ choice: { options, separate } }: { readonly choice: CopyChoice }) => {
  if (!separate) return null;
  switch (options?._tag) {
    case "Ready":
      return options.uncommitted > 0 ? (
        <p className="px-chat-gutter text-sm text-subtle">
          {formatCount(options.uncommitted, "uncommitted change")} won’t be in the separate copy.
        </p>
      ) : null;
    case "Blocked":
      return (
        <Item.Panel className="flex max-h-80 flex-col gap-3">
          <ReviewSettings repository={options.repository} settings={options.settings} />
        </Item.Panel>
      );
    case "Failed":
      return <p className="px-chat-gutter text-sm text-danger">{options.message}</p>;
    default:
      return null;
  }
};
