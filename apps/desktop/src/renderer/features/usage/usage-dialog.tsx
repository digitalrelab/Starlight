import { buttonStyle, ContentDialog, type ContentDialogProps } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { CurrentUsage } from "./current-usage.tsx";

type Props = Pick<ContentDialogProps, "open" | "onOpenChange">;

export const UsageDialog = ({ open, onOpenChange }: Props) => (
  <ContentDialog
    open={open}
    onOpenChange={onOpenChange}
    title="Usage"
    actions={
      <Link
        to="/settings/usage"
        search={{ view: "history" }}
        className={buttonStyle("ghost", "text-subtle")}
        onClick={() => onOpenChange(false)}
      >
        Usage history
      </Link>
    }
  >
    <div className="flex flex-col gap-6">
      <CurrentUsage />
    </div>
  </ContentDialog>
);
