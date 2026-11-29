import { Add01Icon, FilterIcon } from "@hugeicons-pro/core-stroke-rounded";
import { groupOf, type ItemKind } from "@starlight/client";
import { Button, Icon, IconButton, Menu, useLingeringPopup, useSteady } from "@starlight/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { KindIcon, kindLabelOf } from "#renderer/features/files/kind-icon.tsx";
import { PROPERTY_GROUPS } from "#renderer/features/files/properties.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { type Choice, facetOf } from "./facets.tsx";
import {
  type FacetKey,
  FILE_FACET_KEYS,
  type Filter,
  type Item,
  kindsIn,
  newRule,
  type Rule,
  toggleKind,
} from "./filter.ts";
import { type Edit, useFilterSource } from "./source.ts";
import { matchesText, useChoices } from "./use-choices.tsx";
import { ChoiceLabel, CustomRangeItem, iconOf, ValueMenu } from "./values.tsx";

export const GROUP_LABEL = "Group";

const QUICK_KINDS: ReadonlyArray<ItemKind> = ["image", "video", "audio", "document", "markdown"];

const usePresentQuery = () => {
  const { queries } = useStarlight();
  const { projectId, directory, scope } = useFilterSource();
  return queries.presentProperties(projectId, directory, scope);
};

const usePresentGroups = () => {
  const present = useQuery({ ...usePresentQuery(), placeholderData: keepPreviousData });
  return [...Map.groupBy(useSteady(present.data) ?? [], groupOf)];
};

interface AddProps {
  readonly add: (rule: Rule) => void;
}

interface FacetProps extends AddProps {
  readonly facetKey: FacetKey;
  readonly term: string;
}

interface ChoiceItemsProps extends AddProps {
  readonly facetKey: FacetKey;
  readonly choices: ReadonlyArray<Choice>;
}

const ChoiceItems = ({ facetKey, choices, add }: ChoiceItemsProps) =>
  choices.map((choice) => (
    <Menu.Item
      key={choice.value}
      icon={iconOf(facetOf(facetKey), choice)}
      onClick={() => add(newRule(facetKey, choice.value))}
    >
      <ChoiceLabel {...choice} />
    </Menu.Item>
  ));

const NewRuleChoices = ({ facetKey, term, add }: FacetProps) => {
  const { choices, isPending } = useChoices(facetKey, [], term);
  return (
    <>
      <ChoiceItems facetKey={facetKey} choices={choices} add={add} />
      {isPending ? <Menu.Pending /> : null}
      {term === "" ? (
        <CustomRangeItem facet={facetOf(facetKey)} onApply={(value) => add(newRule(facetKey, value))} />
      ) : null}
    </>
  );
};

const FacetMatches = ({ facetKey, term, add }: FacetProps) => {
  const { choices } = useChoices(facetKey, [], term);
  return choices.length === 0 ? null : (
    <Menu.Group>
      <Menu.GroupLabel>{facetOf(facetKey).label}</Menu.GroupLabel>
      <ChoiceItems facetKey={facetKey} choices={choices} add={add} />
    </Menu.Group>
  );
};

interface FacetMenusProps extends AddProps {
  readonly keys: ReadonlyArray<FacetKey>;
  readonly hint?: string;
}

const FacetMenus = ({ keys, hint, add }: FacetMenusProps) =>
  keys.map((key) => {
    const facet = facetOf(key);
    return (
      <ValueMenu
        key={key}
        facet={facet}
        submenu
        trigger={
          <Menu.SubmenuTrigger icon={facet.icon} hint={hint}>
            {facet.label}
          </Menu.SubmenuTrigger>
        }
      >
        {(term) => <NewRuleChoices facetKey={key} term={term} add={add} />}
      </ValueMenu>
    );
  });

const SearchResults = ({ term, add }: AddProps & { readonly term: string }) => {
  const groups = usePresentGroups();
  const matching = <Key extends FacetKey>(keys: ReadonlyArray<Key>) =>
    keys.filter((key) => matchesText(facetOf(key).label, term));
  return (
    <>
      <FacetMenus keys={matching(FILE_FACET_KEYS)} add={add} />
      {groups.map(([group, keys]) => (
        <FacetMenus key={group} keys={matching(keys)} hint={PROPERTY_GROUPS[group].label} add={add} />
      ))}
      {FILE_FACET_KEYS.map((key) => (
        <FacetMatches key={key} facetKey={key} term={term} add={add} />
      ))}
    </>
  );
};

interface FacetListProps extends AddProps {
  readonly kinds: ReadonlyArray<string>;
  readonly toggle: (kind: ItemKind) => void;
}

const FacetList = ({ add, kinds, toggle }: FacetListProps) => {
  const groups = usePresentGroups();
  return (
    <>
      <div className="flex flex-wrap gap-1.5 p-1">
        {QUICK_KINDS.map((kind) => (
          <Menu.PillItem
            key={kind}
            icon={<KindIcon kind={kind} size={14} />}
            closeOnClick
            checked={kinds.includes(kind)}
            onCheckedChange={() => toggle(kind)}
          >
            {kindLabelOf(kind)}
          </Menu.PillItem>
        ))}
      </div>
      <Menu.Separator />
      <FacetMenus keys={FILE_FACET_KEYS} add={add} />
      {groups.length > 0 ? <Menu.Separator /> : null}
      {groups.map(([group, keys]) => {
        const { label, icon } = PROPERTY_GROUPS[group];
        return (
          <Menu.Submenu key={group}>
            <Menu.SubmenuTrigger icon={icon}>{label}</Menu.SubmenuTrigger>
            <Menu.Popup>
              <FacetMenus keys={keys} add={add} />
            </Menu.Popup>
          </Menu.Submenu>
        );
      })}
    </>
  );
};

interface Props<Held extends Item> {
  readonly wanted?: boolean | undefined;
  readonly compact: boolean;
  readonly items: ReadonlyArray<Held>;
  readonly edit: Edit<ReadonlyArray<Held | Rule>>;
  readonly addGroup?: () => Filter;
}

export const AddFilter = <Held extends Item>({
  wanted = true,
  compact,
  items,
  edit,
  addGroup,
}: Props<Held>) => {
  const { queryClient } = useStarlight();
  const { commit } = useFilterSource();
  const present = usePresentQuery();
  const prepare = () => void queryClient.prefetchQuery(present);
  const add = (rule: Rule) => commit(edit([...items, rule]));
  const { shown, popup } = useLingeringPopup(wanted);
  if (!shown) return null;

  return (
    <Menu.Root {...popup} search={{ placeholder: "Filter by…", empty: "No filters" }}>
      <Menu.Trigger
        onPointerEnter={prepare}
        onFocus={prepare}
        render={
          compact ? (
            <IconButton size="sm" icon={Add01Icon} label="Add filter" />
          ) : (
            <Button>
              <Icon icon={FilterIcon} className="text-subtle" />
              Filter
            </Button>
          )
        }
      />
      <Menu.Popup className="max-h-[min(520px,var(--available-height))] w-70">
        {(term) => (
          <>
            {term === "" ? (
              <FacetList
                add={add}
                kinds={kindsIn(items)}
                toggle={(kind) => commit(edit(toggleKind(items, kind)))}
              />
            ) : (
              <SearchResults term={term} add={add} />
            )}
            {addGroup && matchesText(GROUP_LABEL, term) ? (
              <>
                <Menu.Separator />
                <Menu.Item icon={FilterIcon} onClick={() => commit(addGroup())}>
                  {GROUP_LABEL}
                </Menu.Item>
              </>
            ) : null}
          </>
        )}
      </Menu.Popup>
    </Menu.Root>
  );
};
