import { baseName } from "@starlight/client";
import { ReviewSettings } from "#renderer/features/repositories/review-settings.tsx";
import { formatCount } from "#renderer/lib/format.ts";
import type { CopyChoice } from "./use-copy-choice.ts";

export const CopyNotice = ({ choice: { options, place, base } }: { readonly choice: CopyChoice }) => {
  if (place === "project") return null;
  switch (options?._tag) {
    case "Unavailable":
      return (
        <p className="px-chat-gutter text-sm text-danger">
          This project can’t use separate copies. Choose Project files.
        </p>
      );
    case "Ready":
      if (base !== null && !options.bases.includes(base)) {
        return (
          <p className="px-chat-gutter text-sm text-danger">
            Can’t find {baseName(base)}. Choose another branch to start from.
          </p>
        );
      }
      return options.uncommitted > 0 ? (
        <p className="px-chat-gutter text-sm text-subtle">
          {formatCount(options.uncommitted, "uncommitted change")} won’t be in the separate copy.
        </p>
      ) : null;
    case "Blocked":
      return (
        <div className="flex max-h-80 flex-col gap-3 px-chat-gutter py-4">
          <ReviewSettings repository={options.repository} settings={options.settings} />
        </div>
      );
    case "Failed":
      return <p className="px-chat-gutter text-sm text-danger">{options.message}</p>;
    default:
      return null;
  }
};
