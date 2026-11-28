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
import { Badge, cn, Details, PanelCard, Swatch, Tooltip } from "@starlight/ui";
import { formatDuration } from "@starlight/media-player";
import { useQuery } from "@tanstack/react-query";
import { openCommandPalette } from "#renderer/features/navigation/command-palette.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatDate, formatNumber, formatSize } from "#renderer/lib/format.ts";
import { definePanel, type Panel, usePanel } from "#renderer/lib/panel.ts";
import { CARD_BODY, DetailsCard, InspectorCards } from "./cards.tsx";

const DETAILS_GROUP = "media" satisfies PropertyGroup;

type CardGroup = Exclude<PropertyGroup, typeof DETAILS_GROUP>;

const CARDS: Readonly<Record<CardGroup, { readonly label: string; readonly panel: Panel }>> = {
  pixels: { label: "Pixels", panel: definePanel("inspector.pixels") },
};

const formatProperty = ({ key, value }: Property) => {
  if (typeof value !== "number") return String(value);
  return PROPERTIES[key].unit === "seconds" ? formatDuration(value) : formatNumber(value);
};

const shareFormat = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 0 });

const Palette = ({ palette }: Pick<FileDetails, "palette">) => (
  <div className="flex items-center gap-1">
    {palette.map(({ color, share }) => {
      const { name } = shadeOf(color);
      return (
        <Tooltip key={color} label={`${name} · ${shareFormat.format(share)}`}>
          <button
            type="button"
            aria-label={`Find ${name.toLowerCase()} files`}
            className="cursor-interactive rounded-sm focus-ring"
            onClick={() => openCommandPalette(name)}
          >
            <Swatch color={color} />
          </button>
        </Tooltip>
      );
    })}
  </div>
);

interface PropertyCardProps {
  readonly group: CardGroup;
  readonly properties: ReadonlyArray<Property>;
}

const PropertyCard = ({ group, properties }: PropertyCardProps) => {
  const { label, panel } = CARDS[group];
  return (
    <PanelCard title={label} {...usePanel(panel)}>
      <div className={cn(CARD_BODY, "flex flex-wrap gap-1")}>
        {properties.map((property) => (
          <Badge key={property.key}>
            {PROPERTIES[property.key].label}
            {property.value === true ? null : `: ${formatProperty(property)}`}
          </Badge>
        ))}
      </div>
    </PanelCard>
  );
};

interface FileDetailsCardProps {
  readonly entry: Entry;
  readonly directoryName: string;
  readonly details: FileDetails;
}

const FileDetailsCard = ({ entry, directoryName, details }: FileDetailsCardProps) => (
  <DetailsCard>
    <Details.Row label="Kind">{mediaTypeOf(entry.name) ?? "File"}</Details.Row>
    <Details.Row label="Size">{formatSize(entry.size)}</Details.Row>
    {details.dimensions ? (
      <Details.Row label="Dimensions">
        {formatNumber(details.dimensions.width)} × {formatNumber(details.dimensions.height)}
      </Details.Row>
    ) : null}
    {details.properties.map((property) =>
      groupOf(property.key) === DETAILS_GROUP ? (
        <Details.Row key={property.key} label={PROPERTIES[property.key].label}>
          {formatProperty(property)}
        </Details.Row>
      ) : null,
    )}
    <Details.Row label="Folder">{directoryName}</Details.Row>
    <Details.Row label="Created">{formatDate(entry.createdAt)}</Details.Row>
    <Details.Row label="Modified">{formatDate(entry.modifiedAt)}</Details.Row>
    {details.palette.length > 0 ? (
      <Details.Row label="Palette">
        <Palette palette={details.palette} />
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
  const { data: details } = useQuery({
    ...queries.fileDetails(projectId, directory, entry),
    placeholderData: (previous) => (previous?.fileId === entry.fileId ? previous : undefined),
  });
  return (
    <InspectorCards>
      {details ? (
        <>
          <FileDetailsCard entry={entry} directoryName={directoryName} details={details} />
          {[...Map.groupBy(details.properties, ({ key }) => groupOf(key))].map(([group, properties]) =>
            group === DETAILS_GROUP ? null : (
              <PropertyCard key={group} group={group} properties={properties} />
            ),
          )}
        </>
      ) : null}
    </InspectorCards>
  );
};
