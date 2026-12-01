const ACCENTS = /[\u0300-\u036f]/g;

export const foldText = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(ACCENTS, "").normalize("NFC");
