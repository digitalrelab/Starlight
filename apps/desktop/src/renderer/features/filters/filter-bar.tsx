import { Button } from "@starlight/ui";
import { AddFilter } from "./add-filter.tsx";
import { Chain, renderItem } from "./chips.tsx";
import { type Filter, type Item, NEW_GROUP } from "./filter.ts";
import { useFilterSource } from "./source.ts";

const keep = (items: Filter) => items;

interface AddToFilterProps {
  readonly wanted?: boolean;
  readonly compact?: boolean;
}

export const AddToFilter = ({ wanted = true, compact = false }: AddToFilterProps) => {
  const { filter } = useFilterSource();
  return (
    <AddFilter<Item>
      wanted={wanted}
      compact={compact}
      items={filter}
      edit={keep}
      addGroup={() => [...filter, NEW_GROUP]}
    />
  );
};

export const FilterBar = () => {
  const { filter, commit } = useFilterSource();
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-default px-3 py-2">
      <Chain<Item> items={filter} edit={keep}>
        {renderItem}
      </Chain>
      <AddToFilter compact />
      <Button className="ml-auto h-control-sm text-sm text-subtle" onClick={() => commit([])}>
        Clear filters
      </Button>
    </div>
  );
};
