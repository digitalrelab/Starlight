import type { ReactNode } from "react";

const LABEL = "flex items-baseline gap-2 wrap-anywhere";

const QUALIFIED = /^(.+?)\s*\(([^()]+)\)$/;

interface Props {
  readonly label: string;
  readonly variable: string | null;
  readonly htmlFor?: string;
  readonly children: ReactNode;
}

export const SecretRow = ({ label, variable, htmlFor, children }: Props) => {
  const [, name = label, detail] = QUALIFIED.exec(label.trim()) ?? [];
  const content = (
    <>
      <span>{name}</span>
      {detail ? <span className="text-subtle">{detail}</span> : null}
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
