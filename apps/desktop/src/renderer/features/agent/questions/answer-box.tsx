import { ArrowUpIcon } from "@starlight/icons";
import { MarkdownEditor } from "@starlight/markdown/editor";
import { Button, IconButton, Kbd, ScrollArea } from "@starlight/ui";
import { STOP_GLYPH } from "#renderer/features/agent/stop-glyph.tsx";
import { isAnswered } from "./answers.ts";
import type { Asking } from "./use-asking.ts";

interface Props {
  readonly asking: Asking;
  readonly onStop: () => void;
}

/** The message box, while it takes the user's own answer. */
export const AnswerBox = ({ asking, onStop }: Props) => {
  const { questions, index, answer, optionsRef, answerRef, sending, write, next, setOpen } = asking;
  const options = questions[index]?.options.length ?? 0;
  const typed = answer.own.trim() !== "";
  const answered = isAnswered(answer);
  const submit = () => {
    if (answered) next();
  };

  return (
    <form
      inert={sending}
      className="relative flex flex-col gap-2 rounded-xl border border-default bg-surface-raised p-4 shadow-xs"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowUp" || answer.own !== "") return;
        const last = optionsRef.current[options - 1];
        if (!last) return;
        event.preventDefault();
        last.focus();
      }}
    >
      <div className="flex gap-1">
        {options > 0 ? <Kbd shortcut={[String(options + 1)]} className="mt-1 h-fit" /> : null}
        <ScrollArea className="-my-0.5 max-h-[min(16rem,35dvh)] grow" contentClassName="px-1 py-0.5">
          <MarkdownEditor
            key={index}
            ref={answerRef}
            value={answer.own}
            label="Your own answer"
            variant="message"
            className="min-h-12 chat-text"
            placeholder="Something else…"
            onChange={(read) => write(read())}
            onSubmit={submit}
            onCancel={() => setOpen(false)}
          />
        </ScrollArea>
      </div>
      <div className="flex items-center justify-end gap-1">
        {typed ? null : (
          <Button intent={answered ? "secondary" : "ghost"} onClick={next}>
            {!answered ? "Skip" : index === questions.length - 1 ? "Done" : "Next"}
          </Button>
        )}
        <IconButton
          type="button"
          icon={STOP_GLYPH}
          label="Stop"
          className="bg-danger text-danger highlighted:bg-danger-hovered not-aria-pressed:highlighted:text-danger"
          onClick={onStop}
        />
        {typed ? <IconButton type="submit" icon={ArrowUpIcon} label="Answer" /> : null}
      </div>
    </form>
  );
};
