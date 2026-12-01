import { CopyButton } from "@starlight/ui";

export const renderCopyCodeButton = (code: string) => (
  <CopyButton size="sm" failure="Couldn’t copy the code" copy={() => navigator.clipboard.writeText(code)} />
);
