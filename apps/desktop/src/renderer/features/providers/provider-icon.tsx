import { Icon } from "@starlight/icons";
import { providerAppearance } from "./provider-appearance.ts";

interface Props {
  readonly provider: string;
  readonly size?: number;
}

export const ProviderIcon = ({ provider, size = 16 }: Props) => {
  const { icon, color } = providerAppearance(provider);
  return <Icon icon={icon} size={size} className={color} />;
};
