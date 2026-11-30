import { Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Toast } from "@base-ui/react";
import { useStore } from "@starlight/store";
import { cn } from "cn";
import { useEffect } from "react";
import { Button } from "./button.tsx";
import { useFullscreenElement } from "./fullscreen.ts";
import { IconButton } from "./icon-button.tsx";
import { windowFocus } from "./window.ts";

const COUNTDOWN_MS = 5000;

export const toasts = Toast.createToastManager();

interface ToastAction {
  readonly label: string;
  readonly run: () => unknown;
}

type ToastOptions = Omit<Parameters<typeof toasts.add>[0], "actionProps"> & {
  readonly action?: ToastAction | undefined;
};

export const addToast = ({ action, ...options }: ToastOptions) => {
  const toast = toasts.add({
    ...options,
    actionProps: action && {
      children: action.label,
      onClick: () => {
        toasts.close(toast);
        action.run();
      },
    },
  });
};

export const toastFailure = (title: string, description: string, action?: ToastAction) =>
  addToast({ title, description, priority: "high", action });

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

const Countdown = ({ toastId }: { readonly toastId: string }) => {
  useEffect(() => {
    const timer = setTimeout(() => toasts.close(toastId), COUNTDOWN_MS);
    return () => clearTimeout(timer);
  }, [toastId]);
  return null;
};

const Stack = () => {
  const focused = useStore(windowFocus);
  return Toast.useToastManager().toasts.map((toast) => {
    const closesItself = toast.timeout === undefined && toast.transitionStatus !== "ending";
    return (
      <Toast.Root
        key={toast.id}
        toast={toast}
        swipeDirection={["right", "down"]}
        className={cn(
          stacking,
          motion,
          "rounded-lg bg-surface-overlay py-3 ps-4 pe-2 shadow-overlay select-none",
        )}
        render={({ children, ...props }, { expanded }) => (
          <div {...props}>
            {children}
            {closesItself && focused && !expanded ? (
              <Countdown key={toast.updateKey} toastId={toast.id} />
            ) : null}
          </div>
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
    );
  });
};

export const Toaster = () => (
  <Toast.Provider toastManager={toasts} timeout={0}>
    <Toast.Portal container={useFullscreenElement()}>
      <Toast.Viewport className="fixed right-4 bottom-4 z-toast w-[min(24rem,calc(100vw_-_2rem))]">
        <Stack />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
);
