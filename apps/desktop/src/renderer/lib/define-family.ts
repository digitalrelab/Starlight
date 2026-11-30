export const defineFamily = <Member extends object>(define: (id: string) => Member) => {
  const members = new Map<string, Member>();
  return (id: string) => {
    const existing = members.get(id);
    if (existing) return existing;
    const member = define(id);
    members.set(id, member);
    return member;
  };
};
