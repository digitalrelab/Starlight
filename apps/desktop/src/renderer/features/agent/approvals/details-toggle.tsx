import { Icon, type IconProps } from "@starlight/icons";
import { Button, type ButtonProps } from "@starlight/ui";

const ICON_SIZE = 14;

interface Props {
  readonly noun: string;
  readonly shown: boolean;
  readonly icon?: IconProps["icon"];
  readonly intent?: ButtonProps["intent"];
  readonly onChange: (shown: boolean) => void;
}

export const DetailsToggle = ({ noun, shown, icon, intent = "secondary", onChange }: Props) => (
  <Button intent={intent} aria-expanded={shown} onClick={() => onChange(!shown)}>
    {icon ? <Icon icon={icon} size={ICON_SIZE} className="text-subtle" /> : null}
    {shown ? "Hide" : "Show"} {noun}
  </Button>
);
