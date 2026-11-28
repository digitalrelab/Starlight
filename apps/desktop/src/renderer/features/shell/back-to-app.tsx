import { ArrowLeft01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, NavItem } from "@starlight/ui";
import { Link } from "@tanstack/react-router";

const LABEL = "Back to app";

export const BackToAppLink = () => (
  <Link to="/" className="text-link hover:underline">
    {LABEL}
  </Link>
);

export const BackToAppNavItem = () => (
  <NavItem icon={ArrowLeft01Icon} render={<Link to="/" />}>
    {LABEL}
  </NavItem>
);

export const BackToAppButton = () => (
  <IconButton icon={ArrowLeft01Icon} label={LABEL} render={<Link to="/" />} />
);
