import { addToast, toastFailure } from "@starlight/ui";

const toastCopied = () => addToast({ title: "Copied" });

export const copied = (failure: string) => ({ onSuccess: toastCopied, meta: { failure } });

export const copyText = (text: string, failure: string) =>
  navigator.clipboard
    .writeText(text)
    .then(toastCopied, (error: Error) => toastFailure(failure, error.message));
