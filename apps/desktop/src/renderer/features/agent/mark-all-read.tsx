import { TickDouble02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Menu } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly chatIds: ReadonlyArray<string>;
  readonly onMark: (chatIds: ReadonlyArray<string>) => void;
}

export const MarkAllReadMenuItem = ({ chatIds, onMark }: Props) => {
  const { mutations } = useStarlight();
  const { mutate: markRead } = useMutation({
    ...mutations.markChatsRead(),
    meta: { failure: "Couldn’t mark as read" },
  });
  return (
    <Menu.Item
      icon={TickDouble02Icon}
      disabled={chatIds.length === 0}
      onClick={() => {
        onMark(chatIds);
        markRead(chatIds);
      }}
    >
      Mark All as Read
    </Menu.Item>
  );
};
