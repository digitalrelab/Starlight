import { createContext, memo, type ReactNode, use } from "react";

const Closing = createContext(false);

interface FrozenProps {
  readonly closing: boolean;
  readonly children: ReactNode;
}

const Frozen = memo(
  ({ children }: FrozenProps) => children,
  (_, { closing }) => closing,
);

export const Steady = ({ children }: { readonly children: ReactNode }) => (
  <Frozen closing={use(Closing)}>{children}</Frozen>
);

interface SteadyContentProps {
  readonly open: boolean;
  readonly children: ReactNode;
}

export const SteadyContent = ({ open, children }: SteadyContentProps) => (
  <Closing value={!open}>
    <Steady>{children}</Steady>
  </Closing>
);
