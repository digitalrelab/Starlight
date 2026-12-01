import { ArrowDown01Icon, GitBranchIcon } from "@hugeicons-pro/core-stroke-rounded";
import { baseName } from "@starlight/client";
import { Icon, Menu, pickerTrigger } from "@starlight/ui";
import { START_PLACES } from "#renderer/features/projects/start-place.ts";
import { PLACES } from "./places.ts";
import type { CopyChoice } from "./use-copy-choice.ts";

const SHOWN_BASES = 50;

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
  const { options, place, base, setPlace, setBase } = choice;
  if (!options || (options._tag === "Unavailable" && place === "project")) return null;
  const { icon, label } = PLACES[place];
  const unusualBase =
    place === "copy" && options._tag === "Ready" && base !== null && base !== options.recommended
      ? base
      : null;
  return (
    <Menu.Root>
      <Menu.Trigger className={pickerTrigger}>
        <Icon icon={icon} size={14} />
        <span className="truncate">{label}</span>
        {unusualBase === null ? null : (
          <span className="max-w-40 truncate text-subtlest">{baseName(unusualBase)}</span>
        )}
        <Icon icon={ArrowDown01Icon} size={14} className="text-subtlest" />
      </Menu.Trigger>
      <Menu.Popup>
        <Menu.RadioGroup value={place} onValueChange={setPlace}>
          {START_PLACES.map((each) => (
            <Menu.RadioItem key={each} value={each} icon={PLACES[each].icon}>
              {PLACES[each].label}
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
        {place === "copy" && options._tag === "Ready" && base !== null ? (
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
