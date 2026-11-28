import type { ItemKind } from "@starlight/client";
import { renditionUrl } from "#shared/renditions.ts";
import { KindIcon } from "./kind-icon.tsx";
import { useRendition } from "./use-rendition.ts";

const RENDITION_KINDS = new Set<ItemKind>(["image", "video", "audio"]);

interface EntryIconProps {
  readonly kind: ItemKind;
  readonly token: string | null;
  readonly size?: number;
}

const RenditionIcon = ({ kind, token, size }: Required<EntryIconProps> & { readonly token: string }) => {
  const { src } = useRendition(renditionUrl(token, size * window.devicePixelRatio), true);
  return src ? (
    <img
      alt=""
      src={src}
      decoding="async"
      draggable={false}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-xs object-cover"
    />
  ) : (
    <KindIcon kind={kind} size={size} className="shrink-0" />
  );
};

export const EntryIcon = ({ kind, token, size = 16 }: EntryIconProps) =>
  token !== null && RENDITION_KINDS.has(kind) ? (
    <RenditionIcon kind={kind} token={token} size={size} />
  ) : (
    <KindIcon kind={kind} size={size} className="shrink-0" />
  );
