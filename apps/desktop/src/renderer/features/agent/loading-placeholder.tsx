import { Skeleton } from "@starlight/ui";
import { BouncingDots } from "./bouncing-dots.tsx";

export const LoadingPlaceholder = ({ showsDots }: { readonly showsDots: boolean }) =>
  showsDots ? (
    <BouncingDots className="absolute inset-0 size-full transition-opacity duration-900 group-has-data-loaded/loading:opacity-0" />
  ) : (
    <Skeleton className="absolute inset-0 rounded-none group-has-data-loaded/loading:hidden" />
  );
