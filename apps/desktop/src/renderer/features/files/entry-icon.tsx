import { cn } from "@starlight/ui";
import { previewUrl } from "#shared/previews.ts";
import { type ItemKind, KindIcon } from "./kind-icon.tsx";
import { usePreview } from "./use-preview.ts";

const PREVIEWED = new Set<ItemKind>(["image", "video"]);

interface EntryIconProps {
  readonly kind: ItemKind;
  readonly token: string | null;
  readonly size?: number;
  readonly className?: string;
}

const PreviewIcon = ({ kind, token, size = 16, className }: EntryIconProps & { readonly token: string }) => {
  const { src } = usePreview(previewUrl(token, size * window.devicePixelRatio), true);
  return src ? (
    <img
      alt=""
      src={src}
      decoding="async"
      draggable={false}
      style={{ width: size, height: size }}
      className={cn("shrink-0 rounded-xs object-cover", className)}
    />
  ) : (
    <KindIcon kind={kind} size={size} className={className} />
  );
};

export const EntryIcon = ({ token, ...props }: EntryIconProps) =>
  token !== null && PREVIEWED.has(props.kind) ? (
    <PreviewIcon token={token} {...props} />
  ) : (
    <KindIcon {...props} />
  );
