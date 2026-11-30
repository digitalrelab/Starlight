import { Popover, PopoverContent, PopoverTrigger } from "@starlight/ui";
import type { ReactElement } from "react";
import { ProcessOutput } from "./process-output.tsx";

interface Props {
  readonly chatId: string;
  readonly id: string;
  readonly name: string;
  readonly trigger: ReactElement;
}

export const OutputPopover = ({ chatId, id, name, trigger }: Props) => (
  <Popover>
    <PopoverTrigger render={trigger} />
    <PopoverContent
      align="end"
      aria-label={`${name}’s output`}
      className="max-h-[min(30rem,var(--available-height))] w-[min(36rem,var(--available-width))] gap-3"
    >
      <ProcessOutput chatId={chatId} id={id} />
    </PopoverContent>
  </Popover>
);
