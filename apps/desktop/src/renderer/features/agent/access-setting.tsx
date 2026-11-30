import { Alert02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { ConfirmDialog, Item } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { SettingsSelect } from "#renderer/features/settings/settings-select.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { ACCESS_DESCRIPTIONS, ACCESS_LABELS, ACCESS_LEVELS, useSetAccess } from "./access.ts";

export const AccessSetting = () => {
  const { queries } = useStarlight();
  const { data: access } = useSuspenseQuery(queries.agentAccess());
  const { mutate: setAccess } = useSetAccess();
  const [confirming, setConfirming] = useState(false);
  return (
    <Item.Root>
      <Item.Content>
        <Item.Title htmlFor="access">Agent access</Item.Title>
        <Item.Description className={access === "full" ? "text-danger" : undefined}>
          {ACCESS_DESCRIPTIONS[access]}
        </Item.Description>
      </Item.Content>
      <SettingsSelect
        id="access"
        values={ACCESS_LEVELS}
        labels={ACCESS_LABELS}
        danger="full"
        value={access}
        onValueChange={(next) => {
          if (next === "full" && access !== "full") setConfirming(true);
          else setAccess(next);
        }}
      />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        action="Allow full access"
        subject="All chats and projects"
        message="Agents can change or delete any of your files and run any command, even outside your projects. They’ll only ask for secrets. Anything else waiting for your OK will be allowed."
        icon={Alert02Icon}
        onConfirm={() => setAccess("full")}
      />
    </Item.Root>
  );
};
