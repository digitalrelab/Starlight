const VERSION = /\d+(?:\.\d+)+\S*/;

export const parseVersion = (text: string) => VERSION.exec(text)?.[0] ?? text;

const partsOf = (version: string) => version.split(".").map(Number);

export const isNewer = (version: string, than: string) => {
  const [a, b] = [partsOf(version), partsOf(than)];
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return false;
};

export const requireVersion = (name: string, version: string, oldest: string) => {
  if (isNewer(oldest, version)) throw new Error(`${name} is out of date. Update it, then try again.`);
};
