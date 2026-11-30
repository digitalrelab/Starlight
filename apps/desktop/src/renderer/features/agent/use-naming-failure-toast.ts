import { toasts } from "@starlight/ui";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { whenFocused } from "#renderer/lib/window.ts";

const TOAST = "chat-naming-failure";

export const useNamingFailureToast = () => {
  const { subscriptions } = useStarlight();
  const router = useRouter();

  useEffect(() => {
    let cancel = () => {};
    const unsubscribe = subscriptions.chatNamingFailure((failure) => {
      cancel();
      if (!failure) return toasts.close(TOAST);
      cancel = whenFocused(() => {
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
      });
    });
    return () => {
      cancel();
      unsubscribe();
    };
  }, [subscriptions, router]);
};
