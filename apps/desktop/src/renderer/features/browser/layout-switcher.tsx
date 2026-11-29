import { SegmentedControl, SegmentedControlItem } from "@starlight/ui";
import { type LayoutId, layoutIdsFor, layouts } from "./layouts/registry.ts";

interface Props {
  readonly value: LayoutId;
  readonly filtering: boolean;
  readonly onChange: (layout: LayoutId) => void;
}

export const LayoutSwitcher = ({ value, filtering, onChange }: Props) => (
  <SegmentedControl value={value} onValueChange={onChange} aria-label="Layout">
    {layoutIdsFor(filtering).map((id) => (
      <SegmentedControlItem key={id} value={id} icon={layouts[id].icon} label={layouts[id].label} />
    ))}
  </SegmentedControl>
);
