import type { EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export const useFileSource = (projectId: string, directory: EntryRef, file: EntryRef, enabled: boolean) => {
  const { queries } = useStarlight();
  const { data, isError } = useQuery({ ...queries.fileSource(projectId, directory, file), enabled });
  const [source, setSource] = useState(data);
  if (data && data.version !== source?.version) setSource(data);
  return { source, isError };
};
