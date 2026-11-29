import { ArrowDown01Icon, Folder01Icon, GitBranchIcon } from "@hugeicons-pro/core-stroke-rounded";
import { Icon, Menu, pickerTrigger } from "@starlight/ui";
import type { Workplace } from "./use-workplace.ts";

const SHOWN_BASES = 50;

const nameOf = (base: string) => base.replace(/^refs\/(?:heads|remotes)\//, "");

const PLACES = {
  project: { icon: Folder01Icon, label: "Project files" },
  copy: { icon: GitBranchIcon, label: "Separate copy" },
} as const;

type Place = keyof typeof PLACES;

interface BasesProps {
  readonly bases: ReadonlyArray<string>;
  readonly base: string;
  readonly query: string;
  readonly onChange: (base: string) => void;
}

const Bases = ({ bases, base, query, onChange }: BasesProps) => {
  const found = bases.filter((each) => nameOf(each).toLowerCase().includes(query.toLowerCase()));
  return (
    <Menu.RadioGroup value={base} onValueChange={onChange}>
      {found.slice(0, SHOWN_BASES).map((each) => (
        <Menu.RadioItem key={each} value={each}>
          <span className="truncate">{nameOf(each)}</span>
        </Menu.RadioItem>
      ))}
    </Menu.RadioGroup>
  );
};

export const WorkplacePicker = ({ workplace }: { readonly workplace: Workplace }) => {
  const { options, separate, base, setSeparate, setBase } = workplace;
  if (!options || options._tag === "Unavailable") return null;
  const place: Place = separate ? "copy" : "project";
  const { icon, label } = PLACES[place];
  return (
    <Menu.Root>
      <Menu.Trigger className={pickerTrigger}>
        <Icon icon={icon} size={14} />
        <span>{label}</span>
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
              <Menu.SubmenuTrigger icon={GitBranchIcon} hint={nameOf(base)}>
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
