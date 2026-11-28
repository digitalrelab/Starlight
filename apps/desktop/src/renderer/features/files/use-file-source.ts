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
  const [source, setSource] = useState(data);
  const isSettled = !source || !isFetching;
  if (data && isSettled && data.version !== source?.version) setSource(data);
  return { source, isError };
};
