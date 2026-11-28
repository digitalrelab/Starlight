import { InformationCircleIcon } from "@hugeicons-pro/core-stroke-rounded";
import { cn, Icon, type IconProps, Item } from "@starlight/ui";
import type { ReactNode } from "react";

export const ConnectionNote = ({
  className,
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) => (
  <Item.Description className={cn("flex items-center gap-1.5", className)}>
    <Icon icon={InformationCircleIcon} size={14} className="shrink-0" />
    <span className="min-w-0">{children}</span>
  </Item.Description>
);

interface Props {
  readonly icon: IconProps["icon"];
  readonly tile: string;
  readonly name: string;
  readonly version?: string | undefined;
  readonly description: ReactNode;
  readonly action: ReactNode;
}

export const ConnectionRow = ({ icon, tile, name, version, description, action }: Props) => (
  <Item.Root>
    <Item.Main>
      <Item.Media className={cn("size-9 justify-center rounded-lg", tile)}>
        <Icon icon={icon} size={20} />
      </Item.Media>
      <Item.Content>
        <div className="flex items-baseline gap-2">
          <Item.Title>{name}</Item.Title>
          {version ? <span className="text-sm text-subtlest tabular-nums">v{version}</span> : null}
        </div>
        {description}
      </Item.Content>
    </Item.Main>
    {action}
  </Item.Root>
);
