import type { ApprovalAnswer } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import type { MouseEvent } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export const useAnswerApproval = (chatId: string, id: string) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation({
    ...mutations.answerApproval(chatId),
    meta: { failure: "Couldn’t send your answer" },
  });
  const answer = (choice: ApprovalAnswer) => mutate({ id, answer: choice });
  const answerOnClick =
    (choice: ApprovalAnswer) =>
    ({ detail }: MouseEvent) => {
      if (detail <= 1) answer(choice);
    };
  return { answer, answerOnClick, isPending };
};
