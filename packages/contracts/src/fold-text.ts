const ACCENTS = /[̀-ͯ]/g;

export const foldText = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(ACCENTS, "").normalize("NFC");
