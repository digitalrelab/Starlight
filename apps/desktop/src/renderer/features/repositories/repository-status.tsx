import type { Repository } from "@starlight/client";
import { ReviewSettings } from "./review-settings.tsx";

export const RepositoryStatus = ({ repository }: { readonly repository: Repository }) => {
  const { status } = repository;
  switch (status._tag) {
    case "Blocked":
      return <ReviewSettings repository={repository} settings={status.settings} />;
    case "Checking":
      return <p className="text-sm text-subtle">Checking for changes…</p>;
    case "Failed":
      return <p className="text-sm text-danger">{status.message}</p>;
    case "Checked":
      return status.total === 0 ? <p className="text-sm text-subtle">No changes.</p> : null;
  }
};
