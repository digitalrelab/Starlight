import type { ReactNode } from "react";
import { ThumbnailIcon } from "#renderer/features/files/entry-icon.tsx";
import { chip, CHIP_ICON_SIZE } from "#renderer/features/references/chip.ts";

interface Props {
  readonly label: ReactNode;
  readonly url?: string | undefined;
  readonly removed?: boolean;
  readonly onOpen?: () => void;
}

export const ImageChip = ({ label, url, removed = false, onOpen }: Props) => {
  const content = (
    <>
      <ThumbnailIcon kind="image" src={url} size={CHIP_ICON_SIZE} />
      {label}
    </>
  );
  return onOpen ? (
    <button type="button" className={chip(removed)} onClick={onOpen}>
      {content}
    </button>
  ) : (
    <span className={chip(removed)}>{content}</span>
  );
};
