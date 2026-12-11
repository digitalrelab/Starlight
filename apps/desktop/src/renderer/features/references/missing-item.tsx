import { Menu } from "@starlight/ui";
import { MISSING } from "./use-reference.ts";

export const MissingItem = () => (
  <Menu.Item icon={undefined} disabled>
    {MISSING}
  </Menu.Item>
);
