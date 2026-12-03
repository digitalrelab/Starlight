const LOOK = "flex items-baseline gap-2 wrap-anywhere";

const QUALIFIED = /^(.+?)\s*\(([^()]+)\)$/;

interface Props {
  readonly label: string;
  readonly variable: string | null;
  readonly htmlFor?: string;
}

export const SecretLabel = ({ label, variable, htmlFor }: Props) => {
  const [, name = label, detail] = QUALIFIED.exec(label.trim()) ?? [];
  const content = (
    <>
      <span>{name}</span>
      {detail ? <span className="text-subtle">{detail}</span> : null}
      {variable ? <span className="ml-auto font-mono text-accent-yellow">{variable}</span> : null}
    </>
  );
  return htmlFor ? (
    <label htmlFor={htmlFor} className={LOOK}>
      {content}
    </label>
  ) : (
    <div className={LOOK}>{content}</div>
  );
};
