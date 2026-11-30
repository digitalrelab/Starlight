import type { Activity, DepartureAction } from "@starlight/contracts";

const VERBS: Record<DepartureAction, string> = { restart: "Restarting", quit: "Quitting" };

export const WAITING_FOR_OK = "Waiting for your OK";

const nounFor = (count: number, noun: string) => (count === 1 ? noun : `${noun}s`);

const pronounFor = (count: number) => (count === 1 ? "it" : "them");

const countOf = (count: number, noun: string) => `${count} ${nounFor(count, noun)}`;

export const departureTitle = ({ replies, tasks }: Activity) => {
  const agents = countOf(replies, "agent");
  if (tasks === 0) return `${agents} ${replies === 1 ? "is" : "are"} working`;
  const running = countOf(tasks, "task");
  return replies === 0
    ? `${running} ${tasks === 1 ? "is" : "are"} running`
    : `${agents} and ${running} are running`;
};

export const departureDetail = ({ replies, tasks, servers }: Activity, action: DepartureAction) => {
  const leavingNow = `${VERBS[action]} now`;
  const sentences: Array<string> = [];
  if (replies > 0) {
    const interrupted = replies === 1 ? "the reply" : "the replies";
    sentences.push(
      `${leavingNow} interrupts ${interrupted}, but you can continue ${pronounFor(replies)} later.`,
    );
  }
  if (tasks > 0) {
    const subject = replies > 0 ? "It also" : leavingNow;
    sentences.push(
      `${subject} stops the ${nounFor(tasks, "task")}, and you’ll need to run ${pronounFor(tasks)} again.`,
    );
  }
  if (servers > 0) sentences.push(`Your ${nounFor(servers, "server")} will stop either way.`);
  return sentences.join(" ");
};

export const departureProgress = (action: DepartureAction, secondsLeft: number | null) => {
  if (secondsLeft === null) return `${VERBS[action]} when done`;
  return secondsLeft > 0 ? `${VERBS[action]} in ${secondsLeft}s` : `${VERBS[action]}…`;
};

export const serversStop = (servers: number) => `${countOf(servers, "server")} will stop`;
