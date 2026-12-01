const MOD_KEY = navigator.platform.startsWith("Mac") ? "metaKey" : "ctrlKey";

export const holdsMod = (event: MouseEvent | KeyboardEvent) => event[MOD_KEY];
