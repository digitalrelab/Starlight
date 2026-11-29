import { FilterIcon } from "@hugeicons-pro/core-stroke-rounded";
import { FilterChip, Menu, Popover, PopoverContent, PopoverTrigger, Swatch } from "@starlight/ui";
import { Fragment, type ReactNode, useState } from "react";
import { AddFilter, GROUP_LABEL } from "./add-filter.tsx";
import { facetOf } from "./facets.tsx";
import { type Group, isGroup, type Item, otherJoin, replaceAt, type Rule, toggleValue } from "./filter.ts";
import { type Edit, useFilterSource } from "./source.ts";
import { useChoices, useLabelOf } from "./use-choices.tsx";
import { ChoiceLabel, CustomRangeItem, iconOf, ValueMenu } from "./values.tsx";

const SUMMARY_VALUES = 2;

const operatorOf = (negated: boolean, count: number) => {
  if (negated) return count > 1 ? "is none of" : "is not";
  return count > 1 ? "is any of" : "is";
};

interface RuleProps {
  readonly rule: Rule;
  readonly edit: Edit<Rule | null>;
}

const RuleOperator = ({ rule, edit }: RuleProps) => {
  const { commit } = useFilterSource();
  return (
    <Menu.Root>
      <Menu.Trigger render={<FilterChip.Button className="text-subtle" />}>
        {operatorOf(rule.negated, rule.values.length)}
      </Menu.Trigger>
      <Menu.Popup>
        <Menu.RadioGroup<"is" | "not">
          value={rule.negated ? "not" : "is"}
          onValueChange={(operator) => commit(edit({ ...rule, negated: operator === "not" }))}
        >
          <Menu.RadioItem value="is" closeOnClick>
            is
          </Menu.RadioItem>
          <Menu.RadioItem value="not" closeOnClick>
            is not
          </Menu.RadioItem>
        </Menu.RadioGroup>
      </Menu.Popup>
    </Menu.Root>
  );
};

interface RuleValuesProps extends Pick<RuleProps, "rule"> {
  readonly selected: ReadonlyArray<string>;
  readonly onSelect: (values: ReadonlyArray<string>) => void;
  readonly term: string;
}

const RuleValues = ({ rule, selected, onSelect, term }: RuleValuesProps) => {
  const facet = facetOf(rule.facet);
  const { choices, isPending } = useChoices(rule.facet, rule.values, term);
  const [current] = rule.values;
  const replaceCurrent = (value: string) => {
    const values = rule.values.map((held) => (held === current ? value : held));
    onSelect([...new Set(values)]);
  };
  return (
    <>
      {facet.multiple ? (
        choices.map((choice) => (
          <Menu.CheckboxItem
            key={choice.value}
            icon={iconOf(facet, choice)}
            checked={selected.includes(choice.value)}
            onCheckedChange={() => onSelect(toggleValue(selected, choice.value))}
          >
            <ChoiceLabel {...choice} />
          </Menu.CheckboxItem>
        ))
      ) : (
        <Menu.RadioGroup value={current ?? ""} onValueChange={(value) => onSelect([value])}>
          {choices.map((choice) => (
            <Menu.RadioItem key={choice.value} value={choice.value} icon={iconOf(facet, choice)} closeOnClick>
              <ChoiceLabel {...choice} />
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
      )}
      {isPending ? <Menu.Pending /> : null}
      {term === "" ? <CustomRangeItem facet={facet} current={current} onApply={replaceCurrent} /> : null}
    </>
  );
};

const RuleSummary = ({ rule: { facet: key, values } }: Pick<RuleProps, "rule">) => {
  const { noun, colorOf } = facetOf(key);
  const labelOf = useLabelOf(key, values);
  if (values.length > SUMMARY_VALUES) return `${values.length} ${noun}`;
  return values.map((value, index) => {
    const color = colorOf?.(value);
    return (
      <Fragment key={value}>
        {index > 0 ? ", " : null}
        {color === undefined ? null : <Swatch color={color} className="mr-1 size-3 align-[-2px]" />}
        {labelOf(value)}
      </Fragment>
    );
  });
};

const RuleChip = ({ rule, edit }: RuleProps) => {
  const { commit } = useFilterSource();
  const [emptied, setEmptied] = useState<Rule | null>(null);
  const isEmptied = emptied === rule;
  const facet = facetOf(rule.facet);
  const remove = () => commit(edit(null));
  const select = (values: ReadonlyArray<string>) => {
    setEmptied(values.length === 0 ? rule : null);
    if (values.length > 0) commit(edit({ ...rule, values }));
  };
  return (
    <FilterChip.Root>
      <FilterChip.Label icon={facet.icon}>{facet.label}</FilterChip.Label>
      <RuleOperator rule={rule} edit={edit} />
      <ValueMenu
        facet={facet}
        onClosed={isEmptied ? remove : undefined}
        trigger={
          <Menu.Trigger render={<FilterChip.Button />}>
            <RuleSummary rule={rule} />
          </Menu.Trigger>
        }
      >
        {(term) => (
          <RuleValues rule={rule} selected={isEmptied ? [] : rule.values} onSelect={select} term={term} />
        )}
      </ValueMenu>
      <FilterChip.Remove label={facet.label} onRemove={remove} />
    </FilterChip.Root>
  );
};

interface ChainProps<Held extends Item> {
  readonly items: ReadonlyArray<Held>;
  readonly edit: Edit<ReadonlyArray<Held>>;
  readonly children: (item: Held, edit: Edit<Held | null>) => ReactNode;
}

export const Chain = <Held extends Item>({ items, edit, children }: ChainProps<Held>) => {
  const { commit } = useFilterSource();
  return items.map((item, index) => (
    <span key={index} className="flex max-w-full items-center gap-1.5">
      {index === 0 ? null : (
        <FilterChip.Join
          aria-label={`Switch to ${otherJoin(item.join)}`}
          onClick={() => commit(edit(items.with(index, { ...item, join: otherJoin(item.join) })))}
        >
          {item.join}
        </FilterChip.Join>
      )}
      {children(item, (next) => edit(replaceAt(items, index, next)))}
    </span>
  ));
};

const renderRule = (rule: Rule, edit: Edit<Rule | null>) => <RuleChip rule={rule} edit={edit} />;

interface GroupProps {
  readonly group: Group;
  readonly edit: Edit<Group | null>;
}

const GroupChip = ({ group, edit }: GroupProps) => {
  const { commit } = useFilterSource();
  const { rules } = group;
  const editRules = (next: ReadonlyArray<Rule>) => edit({ ...group, rules: next });
  const summary = rules
    .map(({ facet, join }, index) => `${index === 0 ? "" : `${join} `}${facetOf(facet).label}`)
    .join(" ");
  return (
    <FilterChip.Root>
      <FilterChip.Label icon={FilterIcon}>{GROUP_LABEL}</FilterChip.Label>
      <Popover>
        <PopoverTrigger render={<FilterChip.Button />}>{summary || "Empty"}</PopoverTrigger>
        <PopoverContent align="start" className="w-120">
          <div className="flex flex-wrap items-center gap-1.5">
            <Chain items={rules} edit={editRules}>
              {renderRule}
            </Chain>
            <AddFilter compact={rules.length > 0} items={rules} edit={editRules} />
          </div>
        </PopoverContent>
      </Popover>
      <FilterChip.Remove label={GROUP_LABEL} onRemove={() => commit(edit(null))} />
    </FilterChip.Root>
  );
};

export const renderItem = (item: Item, edit: Edit<Item | null>) =>
  isGroup(item) ? <GroupChip group={item} edit={edit} /> : <RuleChip rule={item} edit={edit} />;
