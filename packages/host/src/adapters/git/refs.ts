export const localRef = (branch: string) => `refs/heads/${branch}`;
export const originRef = (branch: string) => `refs/remotes/origin/${branch}`;

const REMOTE_HEAD = originRef("HEAD");
const COMMON_TRUNKS = [originRef("main"), originRef("master"), localRef("main"), localRef("master")];

export const TRUNK_REFS = [REMOTE_HEAD, ...COMMON_TRUNKS];

export const LIST_REFS = ["for-each-ref", "--sort=-committerdate", "--format=%(refname)%00%(symref)"];

export const parseRefs = (output: string) =>
  output
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => {
      const [name = "", target = ""] = line.split("\0");
      return { name, target };
    });

export const trunksIn = (refs: ReturnType<typeof parseRefs>) => {
  const remoteHead = refs.find(({ name }) => name === REMOTE_HEAD)?.target;
  return [
    ...(remoteHead ? [remoteHead] : []),
    ...COMMON_TRUNKS.filter((trunk) => refs.some(({ name }) => name === trunk)),
  ];
};
