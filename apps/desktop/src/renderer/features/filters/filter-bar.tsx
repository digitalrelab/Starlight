import { Button, type LingeringPopup, useLingeringPopup } from "@starlight/ui";
import { AddFilter } from "./add-filter.tsx";
import { Chain, renderItem } from "./chips.tsx";
import { type Filter, type Item, NEW_GROUP } from "./filter.ts";
import { useFilterSource } from "./source.ts";

const keep = (items: Filter) => items;

interface AddToFilterProps {
  readonly popup: LingeringPopup;
  readonly compact: boolean;
}

const AddToFilter = ({ popup, compact }: AddToFilterProps) => {
  const { filter } = useFilterSource();
  return (
    <AddFilter<Item>
      popup={popup}
      compact={compact}
      items={filter}
      edit={keep}
      addGroup={() => [...filter, NEW_GROUP]}
    />
  );
};

interface Props {
  readonly wanted: boolean;
}

export const FilterButton = ({ wanted }: Props) => {
  const { shown, popup } = useLingeringPopup(wanted);
  return shown ? <AddToFilter popup={popup} compact={false} /> : null;
};

export const FilterBar = ({ wanted }: Props) => {
  const { filter, commit } = useFilterSource();
  const { shown, popup } = useLingeringPopup(wanted);
  if (!shown) return null;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-default px-3 py-2">
      <Chain<Item> items={filter} edit={keep}>
        {renderItem}
      </Chain>
      <AddToFilter popup={popup} compact />
      <Button className="ml-auto h-control-sm text-sm text-subtle" onClick={() => commit([])}>
        Clear filters
      </Button>
    </div>
  );
};
