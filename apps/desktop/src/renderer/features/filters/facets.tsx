import {
  colorNamed,
  type Condition,
  entryRefOf,
  PROPERTIES,
  type Property,
  type PropertyDefinition,
  PropertyKey,
  type PropertyValue,
  type RangeField,
} from "@starlight/client";
import { COLOR_FAMILIES, shadeNamed } from "@starlight/color";
import {
  CalendarIcon,
  CheckSquareIcon,
  ColorsIcon,
  FileIcon,
  FolderIcon,
  FontIcon,
  HashtagIcon,
  type IconProps,
  PencilSquareIcon,
  WeighingScaleIcon,
} from "@starlight/icons";
import type { Glyph } from "@starlight/ui";
import { isItemKind, itemKinds, KindIcon, kindLabelOf } from "#renderer/features/files/kind-icon.tsx";
import { dayOf, daysFrom } from "#renderer/lib/days.ts";
import type { FacetKey, FileFacetKey } from "./filter.ts";
import { DAYS, DURATIONS, exactly, NUMBERS, type Ranges, rangesOf } from "./ranges.ts";

export interface Choice {
  readonly value: string;
  readonly label: string;
  readonly detail?: string | undefined;
  readonly icon?: Glyph | undefined;
}

export interface CustomRange {
  readonly kind: "days" | "amounts";
  readonly ranges: Ranges;
}

export type Lookup =
  | { readonly _tag: "Folders" }
  | {
      readonly _tag: "Values";
      readonly key: PropertyKey;
      readonly encode: (value: PropertyValue) => string;
    };

export interface Facet {
  readonly label: string;
  readonly noun: string;
  readonly icon: IconProps["icon"];
  readonly multiple: boolean;
  readonly choices: ReadonlyArray<Choice>;
  readonly conditionOf: (value: string, today: number) => Condition | null;
  readonly labelOf: (value: string) => string;
  readonly colorOf?: (value: string) => string | undefined;
  readonly lookup?: Lookup;
  readonly suggest?: (term: string) => ReadonlyArray<string>;
  readonly custom?: CustomRange;
}

const oneOf = (choices: ReadonlyArray<Choice>, otherwise = (value: string) => value) => ({
  choices,
  labelOf: (value: string) => choices.find((choice) => choice.value === value)?.label ?? otherwise(value),
});

const MB = 1e6;

const SIZES = [
  { value: "tiny", label: "Under 1 MB", min: null, max: MB - 1 },
  { value: "small", label: "1 – 10 MB", min: MB, max: 10 * MB - 1 },
  { value: "medium", label: "10 – 100 MB", min: 10 * MB, max: 100 * MB - 1 },
  { value: "large", label: "100 MB – 1 GB", min: 100 * MB, max: 1000 * MB - 1 },
  { value: "huge", label: "Over 1 GB", min: 1000 * MB, max: null },
];

export const sizeValueOf = (bytes: number) =>
  SIZES.find(({ min, max }) => (min === null || bytes >= min) && (max === null || bytes <= max))?.value;

export const dayValueOf = (epochMs: number) => exactly(dayOf(new Date(epochMs)));

const PERIODS = [
  { value: "1d", label: "Today", days: 1 },
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "90d", label: "Last 90 days", days: 90 },
  { value: "365d", label: "Last year", days: 365 },
];

const YES = "true";
const NO = "false";

const PRESENCE = [
  { value: YES, label: "Yes" },
  { value: NO, label: "No" },
];

const rangeCondition =
  (field: RangeField, ranges: Ranges) =>
  (value: string): Condition | null => {
    const range = ranges.read(value);
    return range && { _tag: "Range", field, ...range };
  };

const dateFacet = (field: RangeField, label: string, icon: IconProps["icon"]): Facet => {
  const ranges = rangesOf(DAYS);
  const inRange = rangeCondition(field, ranges);
  return {
    label,
    noun: "dates",
    icon,
    multiple: false,
    ...oneOf(PERIODS, ranges.labelOf),
    conditionOf: (value, today) => {
      const period = PERIODS.find((choice) => choice.value === value);
      return period
        ? { _tag: "Range", field, min: daysFrom(today, 1 - period.days), max: null }
        : inRange(value);
    },
    custom: { kind: "days", ranges },
  };
};

const FILE_FACETS: Readonly<Record<FileFacetKey, Facet>> = {
  kind: {
    label: "Type",
    noun: "types",
    icon: FileIcon,
    multiple: true,
    ...oneOf(
      itemKinds.map((kind) => ({
        value: kind,
        label: kindLabelOf(kind),
        icon: <KindIcon kind={kind} />,
      })),
    ),
    conditionOf: (value) => (isItemKind(value) ? { _tag: "Kind", kinds: [value] } : null),
  },
  folder: {
    label: "Folder",
    noun: "folders",
    icon: FolderIcon,
    multiple: true,
    ...oneOf([], () => "A folder"),
    conditionOf: (value) => {
      const folder = entryRefOf(value);
      return folder && { _tag: "Folder", folders: [folder] };
    },
    lookup: { _tag: "Folders" },
  },
  created: dateFacet("createdAt", "Created", CalendarIcon),
  modified: dateFacet("modifiedAt", "Modified", PencilSquareIcon),
  size: {
    label: "Size",
    noun: "sizes",
    icon: WeighingScaleIcon,
    multiple: true,
    ...oneOf(SIZES),
    conditionOf: (value) => {
      const size = SIZES.find((choice) => choice.value === value);
      return size ? { _tag: "Range", field: "size", min: size.min, max: size.max } : null;
    },
  },
  color: {
    label: "Color",
    noun: "colors",
    icon: ColorsIcon,
    multiple: true,
    ...oneOf(
      COLOR_FAMILIES.map((family) => ({ value: family, label: family })),
      (value) => colorNamed(value)?.name ?? value,
    ),
    conditionOf: (value) => {
      const named = colorNamed(value);
      return named && { _tag: "Color", color: named.query };
    },
    colorOf: (value) => shadeNamed(value)?.hex ?? value,
  },
};

const ENCODINGS: Readonly<Record<PropertyDefinition["type"], (value: PropertyValue) => string>> = {
  text: String,
  number: (value) => exactly(String(value)),
  checkbox: String,
};

export const propertyValueOf = ({ key, value }: Property) => ENCODINGS[PROPERTIES[key].type](value);

const PROPERTY_FACETS: Readonly<
  Record<PropertyDefinition["type"], (key: PropertyKey, definition: PropertyDefinition) => Facet>
> = {
  text: (key, { label }) => ({
    label,
    noun: "values",
    icon: FontIcon,
    multiple: true,
    ...oneOf([]),
    conditionOf: (value) => (value === "" ? null : { _tag: "Equals", field: key, value }),
    lookup: { _tag: "Values", key, encode: ENCODINGS.text },
  }),
  number: (key, { label, unit }) => {
    const ranges = rangesOf(unit === "seconds" ? DURATIONS : NUMBERS);
    return {
      label,
      noun: "values",
      icon: HashtagIcon,
      multiple: true,
      ...oneOf([], ranges.labelOf),
      conditionOf: rangeCondition(key, ranges),
      ...(unit === "seconds" ? {} : { lookup: { _tag: "Values", key, encode: ENCODINGS.number } }),
      suggest: ranges.suggest,
      custom: { kind: "amounts", ranges },
    };
  },
  checkbox: (key, { label }) => {
    const checked: Condition = { _tag: "Equals", field: key, value: true };
    return {
      label,
      noun: "values",
      icon: CheckSquareIcon,
      multiple: false,
      ...oneOf(PRESENCE),
      conditionOf: (value) => {
        if (value === YES) return checked;
        return value === NO ? { _tag: "Not", condition: checked } : null;
      },
    };
  },
};

const propertyFacets = Object.fromEntries(
  PropertyKey.literals.map((key) => {
    const definition = PROPERTIES[key];
    return [key, PROPERTY_FACETS[definition.type](key, definition)];
  }),
) as Record<PropertyKey, Facet>;

const FACETS: Readonly<Record<FacetKey, Facet>> = { ...FILE_FACETS, ...propertyFacets };

export const facetKeys = Object.keys(FACETS) as ReadonlyArray<FacetKey>;

export const facetOf = (key: FacetKey) => FACETS[key];

export const accepts = (key: FacetKey, value: string) => facetOf(key).conditionOf(value, 0) !== null;
