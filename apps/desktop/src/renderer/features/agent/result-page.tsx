import type { EntryRef, FileSource } from "@starlight/client";
import { Skeleton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { fileBytes } from "#renderer/features/files/file-bytes.ts";
import { useStarlight } from "#renderer/lib/context.ts";

const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

const Loading = () => <Skeleton className="h-64 rounded-none" />;

const Unavailable = () => <p className="p-4 text-subtle">This page isn’t available anymore</p>;

const Page = ({ source }: { readonly source: FileSource }) => {
  const { data: html, isPending } = useQuery({ ...fileBytes(source), select: decode });
  if (isPending) return <Loading />;
  if (html === undefined) return <Unavailable />;
  return (
    <iframe
      title="Page preview"
      sandbox=""
      srcDoc={html}
      className="block h-64 w-full bg-white scheme-light"
    />
  );
};

export const ResultPage = ({ page }: { readonly page: EntryRef }) => {
  const { queries } = useStarlight();
  const { data: opened, isPending } = useQuery(queries.openedFile(page));
  if (isPending) return <Loading />;
  return opened?.source ? <Page source={opened.source} /> : <Unavailable />;
};
