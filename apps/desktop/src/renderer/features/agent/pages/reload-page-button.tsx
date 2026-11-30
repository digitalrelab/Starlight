import { RefreshCwIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, type IconButtonProps } from "@starlight/ui";
import { reloadPage } from "./page-frames.ts";

interface Props extends Pick<IconButtonProps, "size"> {
  readonly pageId: string;
}

export const ReloadPageButton = ({ pageId, ...props }: Props) => (
  <IconButton {...props} icon={RefreshCwIcon} label="Reload" onClick={() => reloadPage(pageId)} />
);
