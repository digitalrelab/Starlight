import { replaceSelected } from "@starlight/editor";
import { type RefObject, useEffect, useEffectEvent } from "react";
import type { Asking } from "./use-asking.ts";

const DIGIT = /^[1-9]$/;

const isPlainKey = (event: KeyboardEvent) =>
  !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.altKey && !event.isComposing;

/** Number keys choose, arrows move between options, and other typing goes to the answer box. */
export const useQuestionKeys = (asking: Asking, card: RefObject<HTMLElement | null>) => {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const { target, key } = event;
    const inCard = target === document.body || (target instanceof Node && card.current?.contains(target));
    if (!inCard || !isPlainKey(event)) return;
    const { optionsRef, answerRef, questions, progress, choose, setOpen } = asking;
    const options = optionsRef.current.slice(0, questions[progress.get().index]?.options.length ?? 0);
    const at = options.findIndex((option) => option === target);
    const focusOption = (to: number) => {
      const option = options[to];
      if (option) option.focus();
      else answerRef.current?.focusEnd();
    };
    if (key === "Escape") {
      event.preventDefault();
      setOpen(false);
    } else if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      focusOption(key === "ArrowDown" ? at + 1 : Math.max(0, (at === -1 ? options.length : at) - 1));
    } else if (DIGIT.test(key) && Number(key) <= options.length + 1) {
      event.preventDefault();
      if (Number(key) <= options.length) choose(Number(key) - 1);
      else answerRef.current?.focusEnd();
    } else if (key.length === 1 && key !== " ") {
      event.preventDefault();
      answerRef.current?.focusEnd();
      answerRef.current?.insertLater(Promise.resolve(key), replaceSelected);
    }
  });

  useEffect(() => {
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
};
