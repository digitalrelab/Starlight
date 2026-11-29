const HIDDEN_CHARACTERS = /[[\p{C}\p{Z}\p{Default_Ignorable_Code_Point}\u2800]--[ ]]/gv;

export const reveal = (text: string) =>
  text.replace(HIDDEN_CHARACTERS, (character) => `\\u{${character.codePointAt(0)?.toString(16)}}`);

export const revealLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.split("\t").map(reveal).join("\t"))
    .join("\n");
