import { BackToAppLink } from "./back-to-app.tsx";

export const PageError = ({ error }: { readonly error: unknown }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-2">
    <p className="max-w-md text-center text-subtle">
      {error instanceof Error ? error.message : String(error)}
    </p>
    <BackToAppLink />
  </div>
);
