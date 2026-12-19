import type { ReactNode } from "react";
import { reveal } from "#renderer/lib/hidden-characters.ts";

const LABEL = "flex items-baseline gap-2 wrap-anywhere";

interface Props {
  readonly label: string;
  readonly detail: string | null;
  readonly variable: string | null;
  readonly htmlFor?: string;
  readonly children?: ReactNode;
}

export const SecretRow = ({ label, detail, variable, htmlFor, children }: Props) => {
  const content = (
    <>
      <span>{reveal(label)}</span>
      {detail ? <span className="text-subtle">{reveal(detail)}</span> : null}
      {variable ? <span className="ml-auto font-mono text-accent-yellow">{variable}</span> : null}
    </>
  );
  return (
    <div className="flex flex-col gap-1.5">
      {htmlFor ? (
        <label htmlFor={htmlFor} className={LABEL}>
          {content}
        </label>
      ) : (
        <div className={LABEL}>{content}</div>
      )}
      {children}
    </div>
  );
};
