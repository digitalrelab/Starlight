import type { Entry, EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export const useFileSource = (projectId: string, directory: EntryRef, entry: Entry, enabled: boolean) => {
  const { queries } = useStarlight();
  const { data, isError, isFetching } = useQuery({
    ...queries.fileSource(projectId, directory, entry),
    enabled,
  });
  const current = isFetching ? undefined : data;
  const [source, setSource] = useState(current);
  if (current && current.version !== source?.version) setSource(current);
  return { source, isError };
};
