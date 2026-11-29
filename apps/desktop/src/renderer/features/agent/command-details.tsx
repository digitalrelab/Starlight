import { reveal, revealLines } from "#renderer/lib/hidden-characters.ts";

export const CODE = "font-mono text-sm break-all whitespace-pre-wrap";

interface Props {
  readonly command: string;
  readonly directory: string;
}

export const CommandDetails = ({ command, directory }: Props) => (
  <>
    <pre className={CODE}>{revealLines(command)}</pre>
    <p className="text-sm break-all text-subtle">In {reveal(directory)}</p>
  </>
);
