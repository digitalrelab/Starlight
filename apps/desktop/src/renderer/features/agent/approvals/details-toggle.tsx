import { Button } from "@starlight/ui";

interface Props {
  readonly noun: string;
  readonly shown: boolean;
  readonly onChange: (shown: boolean) => void;
}

export const DetailsToggle = ({ noun, shown, onChange }: Props) => (
  <Button intent="secondary" aria-expanded={shown} onClick={() => onChange(!shown)}>
    {shown ? "Hide" : "Show"} {noun}
  </Button>
);
