const PUNCTUATION = " _-,;:!?.'\"()[]{}@*/\\&#%`^+<=>|~$";

const LENGTH_DIGITS = 3;

const numbered = (digits: string) => {
  const value = digits.replace(/^0+(?=.)/, "");
  return String(value.length).padStart(LENGTH_DIGITS, "0") + value;
};

export const sortNameOf = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[ -/:-@[-`{-~]/g, (mark) => String.fromCharCode(1 + PUNCTUATION.indexOf(mark)))
    .replace(/\d+/g, numbered);
