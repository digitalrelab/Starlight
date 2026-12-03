import { addToast, toastFailure } from "@starlight/ui";

export const copyText = (text: string, failure: string) =>
  navigator.clipboard.writeText(text).then(
    () => addToast({ title: "Copied" }),
    (error: Error) => toastFailure(failure, error.message),
  );
