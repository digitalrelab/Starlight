import { addToast, toasts } from "@starlight/ui";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

const TOAST_ID = "chat-naming-failure";

export const useNamingFailureToast = () => {
  const { subscriptions } = useStarlight();
  const router = useRouter();

  useEffect(
    () =>
      subscriptions.chatNamingFailure((failure) => {
        if (!failure) return toasts.close(TOAST_ID);
        addToast({
          id: TOAST_ID,
          title: `${failure.model} couldn’t name your chat`,
          description: failure.reason,
          action: { label: "Change model", run: () => router.navigate({ to: "/settings/chat" }) },
        });
      }),
    [subscriptions, router],
  );
};
