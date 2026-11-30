import type { Activity, DepartureAction } from "@starlight/contracts";

const countOf = (count: number, noun: string) => `${count} ${count === 1 ? noun : `${noun}s`}`;

export const departureTitle = ({ replies, tasks }: Activity) => {
  const agents = countOf(replies, "agent");
  if (tasks === 0) return `${agents} ${replies === 1 ? "is" : "are"} working`;
  const running = countOf(tasks, "task");
  return replies === 0
    ? `${running} ${tasks === 1 ? "is" : "are"} running`
    : `${agents} and ${running} are running`;
};

export const serversStop = (servers: number) => `${countOf(servers, "server")} will stop`;

export const departureDetail = ({ replies, tasks, servers }: Activity, action: DepartureAction) => {
  const now = `If you ${action} now,`;
  const repeat = `will stop, and you’ll need to run ${tasks === 1 ? "it" : "them"} again.`;
  const sentences: Array<string> = [];
  if (replies === 1) sentences.push(`${now} the reply will be interrupted, but you can continue it later.`);
  if (replies > 1) sentences.push(`${now} the replies will be interrupted, but you can continue them later.`);
  if (tasks > 0) {
    const noun = tasks === 1 ? "task" : "tasks";
    sentences.push(replies > 0 ? `The ${noun} ${repeat}` : `${now} the ${noun} ${repeat}`);
  }
  if (servers > 0) sentences.push(`Your ${servers === 1 ? "server" : "servers"} will stop either way.`);
  return sentences.join(" ");
};
