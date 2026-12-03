import { ShowInFileManagerButton, ShowInFileManagerItem } from "#renderer/lib/file-manager.tsx";
import { useShowCopy } from "./use-show-copy.ts";

interface Props {
  readonly copyId: string;
}

export const ShowCopyButton = ({ copyId }: Props) => {
  const show = useShowCopy();
  return <ShowInFileManagerButton size="sm" onClick={() => show(copyId)} />;
};

export const ShowCopyMenuItem = ({ copyId }: Props) => {
  const show = useShowCopy();
  return <ShowInFileManagerItem onClick={() => show(copyId)} />;
};
