import { Button, type ButtonProps, Tooltip } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props extends Pick<ButtonProps, "className" | "children"> {
  readonly chatId: string;
}

export const ContinueFreshButton = ({ chatId, ...props }: Props) => {
  const { mutations } = useStarlight();
  const { mutate: continueFresh, isPending } = useMutation({
    ...mutations.continueFresh(),
    meta: { failure: "Couldn’t continue with fresh context" },
  });
  return (
    <Tooltip label="Keeps your chat and files, but the agent may miss details">
      <Button {...props} intent="secondary" disabled={isPending} onClick={() => continueFresh(chatId)} />
    </Tooltip>
  );
};
