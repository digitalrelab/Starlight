import { type Entry, type EntryRef, type FileDetails, mediaTypeOf, type Property } from "@starlight/client";
import { shadeOf } from "@starlight/color";
import { Badge, cn, Details, PanelCard, ScrollArea, Swatch, Tooltip } from "@starlight/ui";
import { formatDuration } from "@starlight/media-player";
import { useQuery } from "@tanstack/react-query";
import { openCommandPalette } from "#renderer/features/command-palette/command-palette.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatDate, formatNumber, formatSize } from "#renderer/lib/format.ts";
import { definePanel, type Panel, usePanel } from "#renderer/lib/panel.ts";

const NAMESPACES: Readonly<Record<Property["namespace"], { readonly label: string; readonly panel: Panel }>> =
  {
    pixels: { label: "Pixels", panel: definePanel("inspector.pixels") },
  };

const detailsPanel = definePanel("inspector.details");

const BODY = "px-3 pb-3";

const PROPERTY_LABELS: Readonly<Record<string, string>> = {
  "pixels.transparent": "Transparent",
  "pixels.monochrome": "Monochrome",
};

const propertyName = ({ namespace, key }: Property) => `${namespace}.${key}`;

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
  readonly namespace: Property["namespace"];
  readonly properties: ReadonlyArray<Property>;
}

const PropertyCard = ({ namespace, properties }: PropertyCardProps) => {
  const { label, panel } = NAMESPACES[namespace];
  return (
    <PanelCard title={label} {...usePanel(panel)}>
      <div className={cn(BODY, "flex flex-wrap gap-1")}>
        {properties.map((property) => (
          <Badge key={propertyName(property)}>
            {PROPERTY_LABELS[propertyName(property)] ?? property.key}
            {property.value === true ? null : `: ${String(property.value)}`}
          </Badge>
        ))}
      </div>
    </PanelCard>
  );
};

interface DetailsCardProps {
  readonly entry: Entry;
  readonly directoryName: string;
  readonly details: FileDetails;
}

const DetailsCard = ({ entry, directoryName, details }: DetailsCardProps) => (
  <PanelCard title="Details" {...usePanel(detailsPanel)}>
    <Details.Root className={BODY}>
      <Details.Row label="Kind">{mediaTypeOf(entry.name) ?? "File"}</Details.Row>
      <Details.Row label="Size">{formatSize(entry.size)}</Details.Row>
      {details.dimensions ? (
        <Details.Row label="Dimensions">
          {formatNumber(details.dimensions.width)} × {formatNumber(details.dimensions.height)}
        </Details.Row>
      ) : null}
      {details.duration === null ? null : (
        <Details.Row label="Duration">{formatDuration(details.duration)}</Details.Row>
      )}
      <Details.Row label="Folder">{directoryName}</Details.Row>
      <Details.Row label="Created">{formatDate(entry.createdAt)}</Details.Row>
      <Details.Row label="Modified">{formatDate(entry.modifiedAt)}</Details.Row>
      {details.palette.length > 0 ? (
        <Details.Row label="Palette">
          <Palette palette={details.palette} />
        </Details.Row>
      ) : null}
    </Details.Root>
  </PanelCard>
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
    <ScrollArea className="[container-type:inline-size]">
      {details ? (
        <div className="flex flex-col gap-2">
          <DetailsCard entry={entry} directoryName={directoryName} details={details} />
          {[...Map.groupBy(details.properties, (property) => property.namespace)].map(
            ([namespace, properties]) => (
              <PropertyCard key={namespace} namespace={namespace} properties={properties} />
            ),
          )}
        </div>
      ) : null}
    </ScrollArea>
  );
};
