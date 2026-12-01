import { ChevronLeftIcon } from "@starlight/icons";
import { IconButton, NavItem } from "@starlight/ui";
import { Link } from "@tanstack/react-router";

const LABEL = "Back to app";

export const BackToAppLink = () => (
  <Link to="/" className="link hover:underline">
    {LABEL}
  </Link>
);

export const BackToAppNavItem = () => (
  <NavItem icon={ChevronLeftIcon} render={<Link to="/" />}>
    {LABEL}
  </NavItem>
);

export const BackToAppButton = () => (
  <IconButton icon={ChevronLeftIcon} label={LABEL} render={<Link to="/" />} />
);
