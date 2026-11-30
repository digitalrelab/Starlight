const IGNORABLE = /\p{Default_Ignorable_Code_Point}/gu;

const ALIAS_SUFFIX = /[. ]*(?::.*)?$/s;

const withoutAlias = (name: string) =>
  name.replace(IGNORABLE, "").normalize("NFKC").replace(ALIAS_SUFFIX, "").toLowerCase();

export const includesAlias = (names: ReadonlyArray<string>, targets: ReadonlyArray<string>) => {
  const sought = new Set(targets.map(withoutAlias));
  return names.some((name) => sought.has(withoutAlias(name)));
};
