import { toasts } from "@starlight/ui";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

const TOAST = "chat-naming-failure";

export const useNamingFailureToast = () => {
  const { subscriptions } = useStarlight();
  const router = useRouter();

  useEffect(
    () =>
      subscriptions.chatNamingFailure((failure) => {
        if (!failure) return toasts.close(TOAST);
        toasts.add({
          id: TOAST,
          title: `${failure.model} couldn’t name your chat`,
          description: failure.reason,
          actionProps: {
            children: "Change model",
            onClick: () => {
              toasts.close(TOAST);
              void router.navigate({ to: "/settings/chat" });
            },
          },
        });
      }),
    [subscriptions, router],
  );
};
