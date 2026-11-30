import { baseName } from "@starlight/client";
import type { ReactNode } from "react";
import { ReviewSettings } from "#renderer/features/repositories/review-settings.tsx";
import { formatCount } from "#renderer/lib/format.ts";
import type { CopyChoice } from "./use-copy-choice.ts";

const Problem = ({ children }: { readonly children: ReactNode }) => (
  <p className="px-chat-gutter text-sm text-danger">{children}</p>
);

export const CopyNotice = ({ choice: { options, place, base } }: { readonly choice: CopyChoice }) => {
  if (place === "project") return null;
  switch (options?._tag) {
    case "Unavailable":
      return <Problem>This project can’t use separate copies. Choose Project files.</Problem>;
    case "Ready":
      if (base !== null && !options.bases.includes(base)) {
        return <Problem>Can’t find {baseName(base)}. Choose another branch to start from.</Problem>;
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
      return <Problem>{options.message}</Problem>;
    default:
      return null;
  }
};
