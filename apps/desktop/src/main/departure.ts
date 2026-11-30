import {
  type Activity,
  type DepartureAction,
  type DepartureState,
  isBusy,
  NO_ACTIVITY,
} from "@starlight/contracts";
import { app, dialog, type MessageBoxOptions, powerMonitor } from "electron";
import { Effect, SubscriptionRef } from "effect";
import { departureDetail, departureTitle } from "#shared/departure-text.ts";
import type { Host } from "./host.ts";
import { closeWindow, expectQuit } from "./unload-guard.ts";
import type { Updater } from "./updater.ts";
import { appWindows } from "./window.ts";

const COUNTDOWN_MS = 10_000;
const POWER_OFF_MS = 2 * 60 * 1000;

const QUIT_CHOICES = ["wait", "quit", "cancel"] as const;

const askHowToQuit = async (activity: Activity) => {
  const options: MessageBoxOptions = {
    type: "warning",
    message: departureTitle(activity),
    detail: departureDetail(activity, "quit"),
    buttons: ["Quit When Done", "Quit Now", "Cancel"],
    defaultId: QUIT_CHOICES.indexOf("wait"),
    cancelId: QUIT_CHOICES.indexOf("cancel"),
  };
  app.focus({ steal: true });
  const [window] = appWindows;
  const { response } = await (window
    ? dialog.showMessageBox(window, options)
    : dialog.showMessageBox(options));
  return QUIT_CHOICES[response] ?? "cancel";
};

const closeWindows = async () => {
  for (const window of appWindows) if (!(await closeWindow(window))) return false;
  return true;
};

export const createDeparture = (host: Host, updater: Updater, reopen: () => void) => {
  const state = Effect.runSync(
    SubscriptionRef.make<DepartureState>({ activity: NO_ACTIVITY, departure: null }),
  );
  const current = () => SubscriptionRef.getUnsafe(state);
  const patch = (fields: Partial<DepartureState>) =>
    Effect.runSync(SubscriptionRef.set(state, { ...current(), ...fields }));

  let phase: "staying" | "leaving" | "left" = "staying";
  let countdown: ReturnType<typeof setTimeout> | undefined;
  let asking = false;
  let poweringOffAt = -Infinity;

  const stay = () => {
    clearTimeout(countdown);
    if (!current().departure) return;
    patch({ departure: null });
    host.releaseWork();
  };

  const leave = async (action: DepartureAction) => {
    if (phase !== "staying") return;
    if (action === "restart" && !updater.isReady()) return stay();
    phase = "leaving";
    clearTimeout(countdown);
    if (!(await closeWindows())) {
      phase = "staying";
      return stay();
    }
    await host.shutDown(action === "restart").catch(console.error);
    phase = "left";
    if (action === "quit") app.quit();
    else if (updater.isReady()) updater.install();
    else recover();
  };

  const recover = () => {
    if (phase !== "left") return;
    phase = "staying";
    patch({ departure: null });
    host.restart();
    reopen();
  };

  const leaveIfIdle = async (action: DepartureAction) => {
    const activity = await host.holdWork();
    if (current().departure?.action !== action) return;
    if (!isBusy(activity)) return leave(action);
    update(activity);
  };

  const leaveWhenIdle = (action: DepartureAction) => {
    clearTimeout(countdown);
    patch({ departure: { action, leavesAt: null } });
    return leaveIfIdle(action);
  };

  const update = (activity: Activity) => {
    patch({ activity });
    const { departure } = current();
    if (!departure || phase !== "staying") return;
    const { action, leavesAt } = departure;
    if (isBusy(activity)) {
      clearTimeout(countdown);
      if (leavesAt !== null) patch({ departure: { action, leavesAt: null } });
    } else if (leavesAt === null) {
      const delay = appWindows.size > 0 ? COUNTDOWN_MS : 0;
      patch({ departure: { action, leavesAt: Date.now() + delay } });
      countdown = setTimeout(() => void leaveIfIdle(action), delay);
    }
  };

  const quit = async () => {
    if (asking || phase !== "staying") return;
    const { activity } = current();
    if (!isBusy(activity)) return leave("quit");
    asking = true;
    const choice = await askHowToQuit(activity).finally(() => (asking = false));
    if (phase !== "staying") return;
    if (choice === "wait") return leaveWhenIdle("quit");
    if (choice === "quit") return leave("quit");
    if (current().departure?.action === "quit") stay();
  };

  powerMonitor.on("shutdown", () => {
    poweringOffAt = Date.now();
  });

  app.on("before-quit", (event) => {
    if (phase === "left") return;
    if (Date.now() - poweringOffAt < POWER_OFF_MS) return expectQuit();
    event.preventDefault();
    void quit();
  });

  return {
    state: SubscriptionRef.changes(state),
    update,
    isLeaving: () => phase !== "staying",
    restart: (wait: boolean) => {
      if (phase !== "staying" || !updater.isReady()) return;
      void (wait ? leaveWhenIdle("restart") : leave("restart"));
    },
    cancel: () => {
      if (phase === "staying") stay();
    },
    recover,
  };
};

export type DepartureControl = ReturnType<typeof createDeparture>;
