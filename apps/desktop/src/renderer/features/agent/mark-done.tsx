import { CheckmarkCircle02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, Icon, IconButton, Menu, Tooltip, useShortcuts, useSteady } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { canMarkDone } from "./chat-status.ts";

export const MARK_DONE_ICON = CheckmarkCircle02Icon;

const LABEL = "Mark as Done";
const SHORTCUT = ["Shift", "Meta", "D"];

export const useMarkChatsDone = () => {
  const { mutations } = useStarlight();
  const { mutate } = useMutation({
    ...mutations.markChatsDone(),
    meta: { failure: "Couldn’t mark as done" },
  });
  return (chatIds: ReadonlyArray<string>) => mutate(chatIds);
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
    <Menu.Item icon={MARK_DONE_ICON} onClick={() => markDone([chatId])}>
      {LABEL}
    </Menu.Item>
  ) : null;
};

interface ActionProps {
  readonly onClick: () => void;
}

export const MarkDoneAction = ({ onClick }: ActionProps) => (
  <IconButton icon={MARK_DONE_ICON} label={LABEL} size="sm" onClick={onClick} />
);

interface ButtonProps extends Props {
  readonly onMarked: () => void;
}

export const MarkDoneButton = ({ chatId, onMarked }: ButtonProps) => {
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
          onMarked();
        }}
      >
        <Icon icon={MARK_DONE_ICON} />
        {LABEL}
      </Button>
    </Tooltip>
  ) : null;
};
