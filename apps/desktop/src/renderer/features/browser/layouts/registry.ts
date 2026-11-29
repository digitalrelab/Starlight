import { GridViewIcon, LayoutThreeColumnIcon, ListViewIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { IconProps } from "@starlight/ui";
import type { ComponentType } from "react";
import { GridLayout } from "./grid.tsx";
import { TableLayout } from "./table/table.tsx";
import type { LayoutProps } from "./types.ts";

export interface LayoutDefinition {
  readonly label: string;
  readonly icon: IconProps["icon"];
  readonly component: ComponentType<LayoutProps> | null;
  readonly sortsByColumn?: true;
  readonly needsMedia?: boolean;
}

const definitions = {
  table: { label: "Table", icon: ListViewIcon, component: TableLayout, sortsByColumn: true },
  grid: { label: "Grid", icon: GridViewIcon, component: GridLayout, needsMedia: true },
  panel: { label: "Panel", icon: LayoutThreeColumnIcon, component: null },
} satisfies Record<string, LayoutDefinition>;

export type LayoutId = keyof typeof definitions;

export const layouts: Readonly<Record<LayoutId, LayoutDefinition>> = definitions;

export const DEFAULT_LAYOUT: LayoutId = "table";

export const layoutIds = Object.keys(layouts) as ReadonlyArray<LayoutId>;

export const layoutIdsFor = (filtering: boolean) =>
  filtering ? layoutIds.filter((id) => layouts[id].component) : layoutIds;

export const shownLayout = (id: LayoutId, filtering: boolean): LayoutId =>
  filtering && !layouts[id].component ? "grid" : id;
