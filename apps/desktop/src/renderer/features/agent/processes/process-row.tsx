import { StopIcon } from "@hugeicons-pro/core-solid-rounded";
import { Cancel01Icon, CommandLineIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess } from "@starlight/client";
import { buttonStyle, IconButton, Popover, PopoverContent, PopoverTrigger } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatSpan, MINUTE_MS } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { useNow } from "#renderer/lib/use-now.ts";
import { ProcessOutput } from "./process-output.tsx";

const Uptime = ({ since }: { readonly since: number }) => {
  const now = useNow(MINUTE_MS);
  return <>{formatSpan(Math.max(now - since, 0))}</>;
};

interface Props {
  readonly chatId: string;
  readonly process: AgentProcess;
}

const Detail = ({ process: { status, startedAt } }: Pick<Props, "process">) => {
  switch (status._tag) {
    case "Running":
      return (
        <span className="text-subtle">
          Running for <Uptime since={startedAt} />
        </span>
      );
    case "Stopping":
      return <span className="text-subtle">Stopping…</span>;
    case "Failed":
      return <span className="text-danger">{status.message}</span>;
  }
};

export const ProcessRow = ({ chatId, process }: Props) => {
  const { id, command, status } = process;
  const name = reveal(process.name);
  const { mutations } = useStarlight();
  const stop = useMutation({
    ...mutations.stopProcess(chatId),
    meta: { failure: `Couldn’t stop ${name}` },
  });
  const dismiss = useMutation({
    ...mutations.dismissProcess(chatId),
    meta: { failure: `Couldn’t dismiss ${name}` },
  });

  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <div className="mr-auto flex min-w-0 flex-col">
          <span title={reveal(command)} className="truncate">
            {name}
          </span>
          <span className="text-sm">
            <Detail process={process} />
          </span>
        </div>
        <Popover>
          <PopoverTrigger
            render={<IconButton size="sm" icon={CommandLineIcon} label={`Show ${name}’s output`} />}
          />
          <PopoverContent
            align="end"
            aria-label={`${name}’s output`}
            className="max-h-[min(30rem,var(--available-height))] w-[min(36rem,var(--available-width))] gap-3"
          >
            <ProcessOutput chatId={chatId} process={process} />
          </PopoverContent>
        </Popover>
        {status._tag === "Failed" ? (
          <IconButton
            size="sm"
            icon={Cancel01Icon}
            label={`Dismiss ${name}`}
            disabled={dismiss.isPending}
            onClick={() => dismiss.mutate(id)}
          />
        ) : (
          <IconButton
            size="sm"
            icon={StopIcon}
            label={`Stop ${name}`}
            disabled={stop.isPending || status._tag === "Stopping"}
            onClick={() => stop.mutate(id)}
          />
        )}
      </div>
      {status._tag === "Running" && status.ports.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {status.ports.map((port) => (
            <a
              key={port}
              href={`http://localhost:${port}`}
              target="_blank"
              rel="noreferrer"
              className={buttonStyle("secondary", "h-control-sm px-2 text-sm tabular-nums")}
            >
              localhost:{port}
            </a>
          ))}
        </div>
      ) : null}
    </li>
  );
};
