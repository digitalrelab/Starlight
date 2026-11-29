interface Props {
  readonly waiting: boolean;
  readonly label?: string | undefined;
}

export const Activity = ({ waiting, label = "Thinking…" }: Props) => (
  <span className="w-fit chat-text shimmer-text">{waiting ? "Waiting for your OK…" : label}</span>
);
