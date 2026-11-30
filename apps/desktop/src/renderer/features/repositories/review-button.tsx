import type { GitSetting, ProjectRepository } from "@starlight/client";
import { Button, Popover, PopoverContent, PopoverTrigger, useLingeringPopup } from "@starlight/ui";
import { ReviewSettings } from "./review-settings.tsx";

interface Props {
  readonly repository: ProjectRepository;
  readonly settings: ReadonlyArray<GitSetting> | null;
}

export const ReviewButton = ({ repository, settings }: Props) => {
  const { shown, popup } = useLingeringPopup(settings !== null);
  if (!shown) return null;

  const label = `Review ${repository.name}’s settings`;
  return (
    <Popover {...popup}>
      <PopoverTrigger
        render={
          <Button intent="secondary" aria-label={label} className="shrink-0">
            Review
          </Button>
        }
      />
      <PopoverContent align="end" aria-label={label} className="w-80 gap-3">
        {settings ? (
          <ReviewSettings
            repository={repository}
            settings={settings}
            onCancel={() => popup.onOpenChange(false)}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  );
};
