import type { QuestionsPart } from "@starlight/client";
import { ChatQuestionIcon } from "@starlight/icons";
import { cn } from "@starlight/ui";
import { formatNumber } from "#renderer/lib/format.ts";
import { ASKING } from "#renderer/features/agent/status-looks.ts";
import { StepLine, StepToggle } from "#renderer/features/agent/step-line.tsx";
import { well } from "#renderer/features/agent/well.ts";
import { optionLabelOf } from "./answers.ts";

const ASKED = { icon: ChatQuestionIcon };

const ENDINGS: Partial<Record<QuestionsPart["status"], string>> = {
  skipped: "Skipped",
  stopped: "Stopped",
  interrupted: "Interrupted",
};

const answerTextOf = (answers: ReadonlyArray<string> = []) =>
  answers.length === 0 ? null : answers.map((answer) => optionLabelOf(answer).text).join(", ");

export const QuestionsLine = ({ part }: { readonly part: QuestionsPart }) => {
  const { id, status, questions, answers = [] } = part;
  if (status === "waiting") {
    return (
      <StepLine look={ASKING} emphasized>
        <span>Waiting for your answer…</span>
      </StepLine>
    );
  }
  const texts = questions.map((_, index) => answerTextOf(answers[index]));
  const [first] = questions;
  const title =
    questions.length === 1 && first ? first.header : `${formatNumber(questions.length)} questions`;
  const ending = ENDINGS[status];
  const unanswered = status === "stopped" || status === "interrupted" ? "Not answered" : "Skipped";
  return (
    <StepToggle
      id={id}
      line={
        <StepLine look={ASKED}>
          <span className="shrink-0">{title}</span>
          {ending ? (
            <span className="shrink-0 text-sm text-subtle">{ending}</span>
          ) : (
            <span className="truncate text-default">
              {texts.map((text) => text ?? "Skipped").join(" · ")}
            </span>
          )}
        </StepLine>
      }
    >
      <dl
        className={cn(
          well,
          "mt-2 ml-step-indent flex flex-col gap-2.5 px-3 py-2.5 chat-step-text select-text",
        )}
      >
        {questions.map(({ question }, index) => (
          <div key={index}>
            <dt className="text-subtle">{question}</dt>
            <dd className={cn("wrap-anywhere", texts[index] === null && "text-subtlest")}>
              {texts[index] ?? unanswered}
            </dd>
          </div>
        ))}
      </dl>
    </StepToggle>
  );
};
