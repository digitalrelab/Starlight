import { CopyButton } from "@starlight/ui";
import { revealLines } from "#renderer/lib/hidden-characters.ts";

const highlight = (text: string, variables: ReadonlyArray<string>) =>
  text.split(new RegExp(`(\\$?\\b(?:${variables.join("|")})\\b)`)).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      <span key={index} className="text-accent-yellow">
        {part}
      </span>
    ),
  );

export interface CommandTextProps {
  readonly command: string;
  readonly highlightedVariables?: ReadonlyArray<string>;
}

export const CommandText = ({ command, highlightedVariables }: CommandTextProps) => {
  const shown = revealLines(command);
  return (
    <div className="group/command flex items-start gap-2 py-2.5 pr-2 pl-3 text-base">
      <pre className="min-w-0 flex-1 font-mono wrap-anywhere whitespace-pre-wrap select-text">
        {highlightedVariables ? highlight(shown, highlightedVariables) : shown}
      </pre>
      <div className="flex h-lh items-center opacity-0 transition-opacity select-none group-has-focus-visible/command:opacity-100 group-hover/command:opacity-100 engaged:opacity-100">
        <CopyButton
          size="sm"
          failure="Couldn’t copy the command"
          copy={() => navigator.clipboard.writeText(shown)}
        />
      </div>
    </div>
  );
};
