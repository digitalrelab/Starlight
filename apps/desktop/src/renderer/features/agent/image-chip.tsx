import { ThumbnailIcon } from "#renderer/features/files/entry-icon.tsx";
import { Chip, CHIP_ICON_SIZE, type ChipProps } from "#renderer/features/references/chip.tsx";

interface Props extends Pick<ChipProps, "label" | "unresolved" | "menuTarget" | "onClick"> {
  readonly url?: string | undefined;
}

export const ImageChip = ({ url, ...props }: Props) => (
  <Chip icon={<ThumbnailIcon kind="image" src={url} size={CHIP_ICON_SIZE} />} {...props} />
);
