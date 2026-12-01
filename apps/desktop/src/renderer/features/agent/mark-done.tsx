import { CheckmarkCircle02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, Icon, IconButton, Menu, Tooltip, useShortcuts, useSteady } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { canMarkDone } from "./chat-status.ts";

const ICON = CheckmarkCircle02Icon;
const LABEL = "Mark as Done";
const SHORTCUT = ["Shift", "Meta", "D"];

const useMarkChatsDone = () => {
  const { mutations } = useStarlight();
  return useMutation({ ...mutations.markChatsDone(), meta: { failure: "Couldn’t mark as done" } }).mutate;
};

const useCanMarkDone = (chatId: string) => {
  const { queries } = useStarlight();
  const { data: allowed } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => chats.some(({ id, status }) => id === chatId && canMarkDone(status)),
  });
  return allowed;
};

interface Props {
  readonly chatId: string;
}

export const MarkDoneMenuItem = ({ chatId }: Props) => {
  const shown = useSteady(useCanMarkDone(chatId));
  const markDone = useMarkChatsDone();
  return shown ? (
    <Menu.Item icon={ICON} onClick={() => markDone([chatId])}>
      {LABEL}
    </Menu.Item>
  ) : null;
};

interface AllProps {
  readonly chatIds: ReadonlyArray<string>;
}

export const MarkAllDoneMenuItem = ({ chatIds }: AllProps) => {
  const markDone = useMarkChatsDone();
  return (
    <Menu.Item icon={ICON} disabled={chatIds.length === 0} onClick={() => markDone(chatIds)}>
      Mark All as Done
    </Menu.Item>
  );
};

interface ButtonProps extends Props {
  readonly moveFocus: () => void;
}

export const MarkDoneIconButton = ({ chatId, moveFocus }: ButtonProps) => {
  const markDone = useMarkChatsDone();
  return (
    <IconButton
      icon={ICON}
      label={LABEL}
      size="sm"
      onClick={() => {
        markDone([chatId]);
        moveFocus();
      }}
    />
  );
};

export const MarkDoneButton = ({ chatId, moveFocus }: ButtonProps) => {
  const allowed = useCanMarkDone(chatId);
  const markDone = useMarkChatsDone();
  const run = () => markDone([chatId]);
  useShortcuts([{ shortcut: SHORTCUT, run: allowed ? run : undefined }]);

  return allowed ? (
    <Tooltip label={LABEL} shortcut={SHORTCUT}>
      <Button
        className="order-first"
        onClick={() => {
          run();
          moveFocus();
        }}
      >
        <Icon icon={ICON} />
        {LABEL}
      </Button>
    </Tooltip>
  ) : null;
};
