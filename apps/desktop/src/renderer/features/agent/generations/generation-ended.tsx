import { type GenerationEnded, MCP_SERVER_NAMES } from "@starlight/client";
import { MCP_SERVER_LOOKS } from "#renderer/features/mcp/mcp-server-looks.ts";
import { FAILED } from "#renderer/features/agent/status-looks.ts";
import { StepLine } from "#renderer/features/agent/step-line.tsx";

export const GenerationEndedLine = ({
  part: { server, kind, result },
}: {
  readonly part: GenerationEnded;
}) => {
  const name = MCP_SERVER_NAMES[server];
  const ready = result._tag === "Ready";
  return (
    <StepLine look={ready ? { icon: MCP_SERVER_LOOKS[server].icon } : FAILED}>
      <span className="truncate">
        {ready ? `${name} finished the ${kind}` : `${name} couldn’t finish the ${kind}`}
      </span>
    </StepLine>
  );
};
