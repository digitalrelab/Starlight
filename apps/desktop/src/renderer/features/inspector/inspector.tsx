import {
  type Entry,
  type EntryRef,
  type FileDetails,
  groupOf,
  mediaTypeOf,
  PROPERTIES,
  type Property,
  type PropertyGroup,
} from "@starlight/client";
import { shadeOf } from "@starlight/color";
import { Badge, Details, PanelCard, PanelCardContent, Swatch, Tooltip } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { formatProperty, PROPERTY_GROUPS } from "#renderer/features/files/properties.ts";
import { dayValueOf, propertyValueOf, sizeValueOf } from "#renderer/features/filters/facets.tsx";
import { type FilterLink, type FilterLinker, useFilterLink } from "#renderer/features/filters/filter-link.ts";
import { revealLink } from "#renderer/features/navigation/entry-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatDate, formatNumber, formatSize } from "#renderer/lib/format.ts";
import { definePanel, type Panel, usePanel } from "#renderer/lib/panel.ts";
import { DetailsCard, InspectorCards } from "./cards.tsx";

const DETAILS_GROUP = "media" satisfies PropertyGroup;

type CardGroup = Exclude<PropertyGroup, typeof DETAILS_GROUP>;

const PANELS: Readonly<Record<CardGroup, Panel>> = { pixels: definePanel("inspector.pixels") };

const shareFormat = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 0 });

const ACTIONABLE = "cursor-interactive rounded-sm focus-ring";

const VALUE = `${ACTIONABLE} -mx-1.5 -my-0.5 w-fit px-1.5 py-0.5 hover:bg-neutral-subtle-hovered`;

interface ValueProps {
  readonly link: FilterLink | undefined;
  readonly className?: string;
  readonly children: ReactNode;
}

const Value = ({ link, className = VALUE, children }: ValueProps) =>
  link ? (
    <Link {...link} className={className}>
      {children}
    </Link>
  ) : (
    children
  );

interface PaletteProps extends Pick<FileDetails, "palette"> {
  readonly linkTo: FilterLinker;
}

const Palette = ({ palette, linkTo }: PaletteProps) => (
  <div className="flex items-center gap-1">
    {palette.map(({ color, share }) => {
      const { name } = shadeOf(color);
      const link = linkTo("color", color);
      const swatch = <Swatch color={color} />;
      return (
        <Tooltip key={color} label={`${name} · ${shareFormat.format(share)}`}>
          {link ? (
            <Link {...link} aria-label={`Filter by ${name.toLowerCase()}`} className={ACTIONABLE}>
              {swatch}
            </Link>
          ) : (
            <span>{swatch}</span>
          )}
        </Tooltip>
      );
    })}
  </div>
);

interface PropertyCardProps {
  readonly group: CardGroup;
  readonly properties: ReadonlyArray<Property>;
  readonly linkTo: FilterLinker;
}

const PropertyCard = ({ group, properties, linkTo }: PropertyCardProps) => (
  <PanelCard title={PROPERTY_GROUPS[group].label} {...usePanel(PANELS[group])}>
    <PanelCardContent className="flex flex-wrap gap-1">
      {properties.map((property) => (
        <Value
          key={property.key}
          link={linkTo(property.key, propertyValueOf(property))}
          className={`${ACTIONABLE} group`}
        >
          <Badge className="group-hover:bg-neutral-hovered">
            {PROPERTIES[property.key].label}
            {property.value === true ? null : `: ${formatProperty(property)}`}
          </Badge>
        </Value>
      ))}
    </PanelCardContent>
  </PanelCard>
);

interface FileDetailsCardProps {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly directoryName: string;
  readonly entry: Entry;
  readonly details: FileDetails;
  readonly linkTo: FilterLinker;
}

const FileDetailsCard = ({
  projectId,
  directory,
  directoryName,
  entry,
  details,
  linkTo,
}: FileDetailsCardProps) => (
  <DetailsCard>
    <Details.Row label="Kind">
      <Value link={linkTo("kind", itemKindOf(entry))}>{mediaTypeOf(entry.name) ?? "File"}</Value>
    </Details.Row>
    <Details.Row label="Size">
      <Value link={linkTo("size", sizeValueOf(entry.size))}>{formatSize(entry.size)}</Value>
    </Details.Row>
    {details.dimensions ? (
      <Details.Row label="Dimensions">
        {formatNumber(details.dimensions.width)} × {formatNumber(details.dimensions.height)}
      </Details.Row>
    ) : null}
    {details.properties.map((property) =>
      groupOf(property.key) === DETAILS_GROUP ? (
        <Details.Row key={property.key} label={PROPERTIES[property.key].label}>
          <Value link={linkTo(property.key, propertyValueOf(property))}>{formatProperty(property)}</Value>
        </Details.Row>
      ) : null,
    )}
    <Details.Row label="Folder">
      <Link {...revealLink(entry.ref, { project: projectId, directory })} className={VALUE}>
        {directoryName}
      </Link>
    </Details.Row>
    <Details.Row label="Created">
      <Value link={linkTo("created", dayValueOf(entry.createdAt))}>{formatDate(entry.createdAt)}</Value>
    </Details.Row>
    <Details.Row label="Modified">
      <Value link={linkTo("modified", dayValueOf(entry.modifiedAt))}>{formatDate(entry.modifiedAt)}</Value>
    </Details.Row>
    {details.palette.length > 0 ? (
      <Details.Row label="Palette">
        <Palette palette={details.palette} linkTo={linkTo} />
      </Details.Row>
    ) : null}
  </DetailsCard>
);

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly directoryName: string;
  readonly entry: Entry;
}

export const Inspector = ({ projectId, directory, directoryName, entry }: Props) => {
  const { queries } = useStarlight();
  const linkTo = useFilterLink(projectId);
  const { data: details } = useQuery({
    ...queries.fileDetails(projectId, directory, entry),
    placeholderData: (previous) => (previous?.fileId === entry.fileId ? previous : undefined),
  });
  return (
    <InspectorCards>
      {details ? (
        <>
          <FileDetailsCard
            projectId={projectId}
            directory={directory}
            directoryName={directoryName}
            entry={entry}
            details={details}
            linkTo={linkTo}
          />
          {[...Map.groupBy(details.properties, ({ key }) => groupOf(key))].map(([group, properties]) =>
            group === DETAILS_GROUP ? null : (
              <PropertyCard key={group} group={group} properties={properties} linkTo={linkTo} />
            ),
          )}
        </>
      ) : null}
    </InspectorCards>
  );
};
