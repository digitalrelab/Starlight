import { AlbumIcon, GridIcon } from "@hugeicons-pro/core-stroke-rounded";
import { PROPERTIES, type Property, type PropertyGroup } from "@starlight/client";
import { formatDuration } from "@starlight/media-player";
import type { IconProps } from "@starlight/ui";
import { formatNumber } from "#renderer/lib/format.ts";

interface PropertyGroupDefinition {
  readonly label: string;
  readonly icon: IconProps["icon"];
}

export const PROPERTY_GROUPS: Readonly<Record<PropertyGroup, PropertyGroupDefinition>> = {
  media: { label: "Media", icon: AlbumIcon },
  pixels: { label: "Pixels", icon: GridIcon },
};

export const formatProperty = ({ key, value }: Property) => {
  if (typeof value !== "number") return String(value);
  return PROPERTIES[key].unit === "seconds" ? formatDuration(value) : formatNumber(value);
};
