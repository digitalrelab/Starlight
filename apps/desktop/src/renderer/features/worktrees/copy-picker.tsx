import { ArrowDown01Icon, Folder01Icon, GitBranchIcon } from "@hugeicons-pro/core-stroke-rounded";
import { baseName } from "@starlight/client";
import { Icon, Menu, pickerTrigger } from "@starlight/ui";
import { SEPARATE_COPY } from "./separate-copy.ts";
import type { CopyChoice } from "./use-copy-choice.ts";

const SHOWN_BASES = 50;

const PLACES = {
  project: { icon: Folder01Icon, label: "Project files" },
  copy: SEPARATE_COPY,
} as const;

type Place = keyof typeof PLACES;

interface BasesProps {
  readonly bases: ReadonlyArray<string>;
  readonly base: string;
  readonly query: string;
  readonly onChange: (base: string) => void;
}

const Bases = ({ bases, base, query, onChange }: BasesProps) => {
  const found = bases.filter((each) => baseName(each).toLowerCase().includes(query.toLowerCase()));
  return (
    <Menu.RadioGroup value={base} onValueChange={onChange}>
      {found.slice(0, SHOWN_BASES).map((each) => (
        <Menu.RadioItem key={each} value={each}>
          <span className="truncate">{baseName(each)}</span>
        </Menu.RadioItem>
      ))}
    </Menu.RadioGroup>
  );
};

export const CopyPicker = ({ choice }: { readonly choice: CopyChoice }) => {
  const { options, separate, base, setSeparate, setBase } = choice;
  if (!options || options._tag === "Unavailable") return null;
  const place: Place = separate ? "copy" : "project";
  const { icon, label } = PLACES[place];
  return (
    <Menu.Root>
      <Menu.Trigger className={pickerTrigger}>
        <Icon icon={icon} size={14} />
        <span className="truncate">{label}</span>
        <Icon icon={ArrowDown01Icon} size={14} className="text-subtlest" />
      </Menu.Trigger>
      <Menu.Popup>
        <Menu.RadioGroup<Place> value={place} onValueChange={(next) => setSeparate(next === "copy")}>
          <Menu.RadioItem value="project" icon={PLACES.project.icon}>
            {PLACES.project.label}
          </Menu.RadioItem>
          <Menu.RadioItem value="copy" icon={PLACES.copy.icon}>
            {PLACES.copy.label}
          </Menu.RadioItem>
        </Menu.RadioGroup>
        {separate && options._tag === "Ready" && base !== null ? (
          <>
            <Menu.Separator />
            <Menu.Submenu search={{ placeholder: "Find branches…", empty: "No branches" }}>
              <Menu.SubmenuTrigger icon={GitBranchIcon} hint={baseName(base)}>
                Start from
              </Menu.SubmenuTrigger>
              <Menu.Popup className="max-h-[min(360px,var(--available-height))] w-70">
                {(query) => <Bases bases={options.bases} base={base} query={query} onChange={setBase} />}
              </Menu.Popup>
            </Menu.Submenu>
          </>
        ) : null}
      </Menu.Popup>
    </Menu.Root>
  );
};
