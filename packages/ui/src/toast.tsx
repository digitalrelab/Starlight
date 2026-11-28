import { Toast } from "@base-ui/react";

export const toasts = Toast.createToastManager();

const Stack = () =>
  Toast.useToastManager().toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} swipeDirection={["right", "down"]} className="toast">
      <Toast.Content className="toast-content flex flex-col gap-0.5">
        <Toast.Title className="text-base font-medium text-default" />
        <Toast.Description className="text-base text-subtle" />
      </Toast.Content>
    </Toast.Root>
  ));

export const Toaster = () => (
  <Toast.Provider toastManager={toasts}>
    <Toast.Portal>
      <Toast.Viewport className="toast-viewport">
        <Stack />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
);
