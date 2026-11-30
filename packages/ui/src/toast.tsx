import { Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Toast, type ToastManagerAddOptions } from "@base-ui/react";
import { cn } from "cn";
import { Button } from "./button.tsx";
import { useFullscreenElement } from "./fullscreen.ts";
import { IconButton } from "./icon-button.tsx";

const manager = Toast.createToastManager();

const afterWindowFocus = (run: () => void) =>
  window.addEventListener("focus", () => setTimeout(run), { once: true });

export const toasts = {
  add: (toast: ToastManagerAddOptions<object>) => {
    if (document.hasFocus()) return manager.add(toast);
    const id = manager.add({ ...toast, timeout: 0 });
    afterWindowFocus(() => manager.update(id, { timeout: toast.timeout }));
    return id;
  },
  close: manager.close,
};

export const toastFailure = (title: string, description: string) =>
  toasts.add({ title, description, priority: "high" });

const stacking = cn(
  "[--gap:0.5rem] [--peek:0.625rem] [--scale:max(0,1_-_var(--toast-index)*0.05)]",
  "[--height:var(--toast-frontmost-height,var(--toast-height))]",
  "[--stacked-y:calc(var(--toast-swipe-movement-y)_-_var(--toast-index)*var(--peek)_-_(1_-_var(--scale))*var(--height))]",
  "[--expanded-y:calc(var(--toast-swipe-movement-y)_-_var(--toast-offset-y)_-_var(--toast-index)*var(--gap))]",
  "absolute inset-x-0 bottom-0 z-[calc(1000_-_var(--toast-index))] h-(--height) origin-bottom",
  "[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--stacked-y))_scale(var(--scale))]",
  "data-[expanded]:h-(--toast-height) data-[expanded]:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--expanded-y))]",
  "after:absolute after:inset-x-0 after:top-full after:h-[calc(var(--gap)_+_1px)]",
);

const motion = cn(
  "[transition:transform_0.45s_cubic-bezier(0.22,1,0.36,1),opacity_0.45s,height_0.15s] motion-reduce:[transition:opacity_0.2s]",
  "data-[starting-style]:[transform:translateY(150%)] [&[data-ending-style]:not([data-limited],[data-swipe-direction])]:[transform:translateY(150%)]",
  "data-[ending-style]:opacity-0 data-[limited]:opacity-0",
  "data-[swipe-direction=right]:data-[ending-style]:[transform:translateX(calc(var(--toast-swipe-movement-x)_+_150%))_translateY(var(--expanded-y))]",
  "data-[swipe-direction=down]:data-[ending-style]:[transform:translateY(calc(var(--toast-swipe-movement-y)_+_150%))]",
);

const content = cn(
  "flex items-start gap-2 overflow-hidden transition-opacity duration-250",
  "data-[behind]:pointer-events-none data-[behind]:opacity-0 data-[expanded]:pointer-events-auto data-[expanded]:opacity-100",
);

const Stack = () =>
  Toast.useToastManager().toasts.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      swipeDirection={["right", "down"]}
      className={cn(
        stacking,
        motion,
        "rounded-lg bg-surface-overlay py-3 ps-4 pe-2 shadow-overlay select-none",
      )}
    >
      <Toast.Content className={content}>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-0.5">
          <Toast.Title className="text-base font-medium text-default" />
          <Toast.Description className="text-base text-subtle" />
        </div>
        <Toast.Action render={<Button intent="secondary" className="h-control-sm px-2 text-sm" />} />
        <Toast.Close render={<IconButton size="sm" label="Dismiss" icon={Cancel01Icon} />} />
      </Toast.Content>
    </Toast.Root>
  ));

export const Toaster = () => (
  <Toast.Provider toastManager={manager}>
    <Toast.Portal container={useFullscreenElement()}>
      <Toast.Viewport className="fixed right-4 bottom-4 z-toast w-[min(24rem,calc(100vw_-_2rem))]">
        <Stack />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
);
