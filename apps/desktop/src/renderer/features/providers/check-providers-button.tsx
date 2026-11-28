import { RefreshCwIcon } from "@hugeicons-pro/core-stroke-rounded";
import { cn, IconButton } from "@starlight/ui";
import { useCheckProviders } from "./use-check-providers.ts";

export const CheckProvidersButton = () => {
  const { checking, check } = useCheckProviders();
  return (
    <IconButton
      icon={RefreshCwIcon}
      label={checking ? "Checking…" : "Check again"}
      size="sm"
      disabled={checking}
      className={cn(checking && "*:animate-spin")}
      onClick={check}
    />
  );
};
