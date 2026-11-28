import { createLink } from "@tanstack/react-router";
import type { ComponentProps } from "react";

interface Props extends ComponentProps<"a"> {
  readonly current: boolean;
}

const Anchor = ({ current, ...props }: Props) => <a {...props} aria-current={current ? "page" : undefined} />;

export const NavLink = createLink(Anchor);
