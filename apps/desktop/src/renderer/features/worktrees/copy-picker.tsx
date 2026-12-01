import { ArrowDown01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { baseName } from "@starlight/client";
import { Icon, Menu, pickerTrigger } from "@starlight/ui";
import { START_PLACES } from "#renderer/features/projects/start-place.ts";
import { matchesText } from "#renderer/lib/matches-text.ts";
import { PLACES } from "./places.ts";
import type { CopyChoice } from "./use-copy-choice.ts";

const SHOWN_BASES = 50;

interface BasesProps {
  readonly bases: ReadonlyArray<string>;
  readonly base: string | null;
  readonly query: string;
  readonly onChange: (base: string) => void;
}

const Bases = ({ bases, base, query, onChange }: BasesProps) => {
  const found = bases.filter((each) => matchesText(baseName(each), query));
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
  const ready = options._tag === "Ready" ? options : null;
  const copyBase = place === "copy" ? base : null;
  return (
    <Menu.Root>
      <Menu.Trigger className={pickerTrigger}>
        <Icon icon={icon} size={14} />
        <span className="truncate">{label}</span>
        {ready && copyBase !== null && copyBase !== ready.recommended ? (
          <span className="max-w-40 truncate text-subtlest">{baseName(copyBase)}</span>
        ) : null}
        <Icon icon={ArrowDown01Icon} size={14} className="text-subtlest" />
      </Menu.Trigger>
      <Menu.Popup align="end">
        <Menu.RadioGroup value={place} onValueChange={setPlace}>
          {START_PLACES.map((each) =>
            each === "copy" && ready ? (
              <Menu.Submenu key={each} search={{ placeholder: "Find branches…", empty: "No branches" }}>
                <Menu.RadioSubmenuTrigger
                  icon={PLACES[each].icon}
                  checked={place === each}
                  onClick={() => setPlace(each)}
                >
                  {PLACES[each].label}
                </Menu.RadioSubmenuTrigger>
                <Menu.Popup className="max-h-[min(360px,var(--available-height))] w-70">
                  {(query) => <Bases bases={ready.bases} base={copyBase} query={query} onChange={setBase} />}
                </Menu.Popup>
              </Menu.Submenu>
            ) : (
              <Menu.RadioItem key={each} value={each} icon={PLACES[each].icon} besideSubmenu={ready !== null}>
                {PLACES[each].label}
              </Menu.RadioItem>
            ),
          )}
        </Menu.RadioGroup>
      </Menu.Popup>
    </Menu.Root>
  );
};
