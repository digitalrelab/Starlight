import type { EntryRef } from "@starlight/client";
import { Skeleton } from "@starlight/ui";
import { skipToken, useQuery } from "@tanstack/react-query";
import { fetchFile } from "#renderer/features/files/fetch-file.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const ResultPage = ({ page }: { readonly page: EntryRef }) => {
  const { queries } = useStarlight();
  const opened = useQuery(queries.openedFile(page));
  const source = opened.data?.source;
  const { data: html, isError } = useQuery({
    queryKey: ["resultPage", source?.token],
    queryFn: source ? () => fetchFile(source).then((response) => response.text()) : skipToken,
  });
  if (isError || opened.isError || opened.data === null) {
    return <p className="p-4 text-base text-subtle">This page isn’t available anymore</p>;
  }
  return html === undefined ? (
    <Skeleton className="h-64 rounded-none" />
  ) : (
    <iframe
      title="Page preview"
      sandbox=""
      srcDoc={html}
      className="block h-64 w-full bg-white scheme-light"
    />
  );
};
