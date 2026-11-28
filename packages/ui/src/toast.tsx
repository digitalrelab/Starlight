import { Toast } from "@base-ui/react";
import { cn } from "cn";
import { scaleMotion } from "./popup.ts";

export const toasts = Toast.createToastManager();

const Stack = () =>
  Toast.useToastManager().toasts.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      className={cn(scaleMotion, "w-90 max-w-full rounded-lg bg-surface-overlay px-4 py-3 shadow-overlay")}
    >
      <Toast.Title className="text-sm text-default" />
      <Toast.Description className="text-sm text-subtle" />
    </Toast.Root>
  ));

export const Toaster = () => (
  <Toast.Provider toastManager={toasts}>
    <Toast.Portal>
      <Toast.Viewport className="fixed inset-x-4 bottom-4 z-toast flex flex-col items-center gap-2 outline-none">
        <Stack />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
);
