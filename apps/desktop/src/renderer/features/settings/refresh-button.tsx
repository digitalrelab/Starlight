import { RefreshCwIcon } from "@starlight/icons";
import { cn, IconButton } from "@starlight/ui";

interface Props {
  readonly refreshing: boolean;
  readonly onRefresh: () => void;
}

export const RefreshButton = ({ refreshing, onRefresh }: Props) => (
  <IconButton
    icon={RefreshCwIcon}
    label="Refresh"
    size="sm"
    disabled={refreshing}
    className={cn(refreshing && "*:animate-spin")}
    onClick={onRefresh}
  />
);
