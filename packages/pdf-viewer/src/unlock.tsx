import { LockPasswordIcon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, Icon } from "@starlight/ui";

interface Props {
  readonly rejected: boolean;
  readonly onUnlock: (password: string) => void;
}

export const Unlock = ({ rejected, onUnlock }: Props) => (
  <form
    className="flex w-64 flex-col items-center gap-3 text-subtle"
    onSubmit={(event) => {
      event.preventDefault();
      const password = new FormData(event.currentTarget).get("password");
      if (typeof password === "string") onUnlock(password);
    }}
  >
    <Icon icon={LockPasswordIcon} size={40} />
    <p aria-live="polite" className={rejected ? "text-danger" : undefined}>
      {rejected ? "That password didn’t work" : "This PDF needs a password"}
    </p>
    <div className="flex w-full gap-1.5">
      <input
        autoFocus
        required
        name="password"
        type="password"
        aria-label="Password"
        className="h-control min-w-0 flex-1 rounded-md bg-neutral px-2 text-default outline-none focus-ring"
      />
      <Button type="submit" intent="secondary">
        Open
      </Button>
    </div>
  </form>
);
