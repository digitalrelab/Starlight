import { ArrowUpIcon } from "@starlight/icons";
import { MarkdownEditor } from "@starlight/markdown/editor";
import { Button, cn, IconButton, Kbd, ScrollArea } from "@starlight/ui";
import { COMPOSER_FRAME, COMPOSER_SCROLL } from "#renderer/features/agent/composer-frame.ts";
import { StopButton } from "#renderer/features/agent/stop-button.tsx";
import { isAnswered } from "./answers.ts";
import { type Asking, useCurrentQuestion } from "./use-asking.ts";

interface Props {
  readonly asking: Asking;
  readonly onStop: () => void;
}

/** The message box, while it takes the user's own answer. */
export const AnswerBox = ({ asking, onStop }: Props) => {
  const { questions, optionsRef, answerRef, sending, write, next, setOpen } = asking;
  const { index, answer, question } = useCurrentQuestion(asking);
  const options = question?.options.length ?? 0;
  const typed = answer.own.trim() !== "";
  const answered = isAnswered(answer);
  const submit = () => {
    if (answered) next();
  };

  return (
    <form
      inert={sending}
      className={COMPOSER_FRAME}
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
        <ScrollArea {...COMPOSER_SCROLL} className={cn(COMPOSER_SCROLL.className, "grow")}>
          <MarkdownEditor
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
        <StopButton onClick={onStop} />
        {typed ? <IconButton type="submit" icon={ArrowUpIcon} label="Answer" /> : null}
      </div>
    </form>
  );
};
