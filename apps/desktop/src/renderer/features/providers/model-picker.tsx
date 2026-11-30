import { StarIcon as StarFilledIcon } from "@hugeicons-pro/core-solid-rounded";
import {
  ArrowDown01Icon,
  ArrowRight01Icon,
  Search01Icon,
  Tick02Icon,
} from "@hugeicons-pro/core-stroke-rounded";
import type { AgentEffort, AgentModel, AgentProvider, ModelChoice } from "@starlight/client";
import {
  cn,
  Icon,
  Kbd,
  pickerTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  useShortcuts,
} from "@starlight/ui";
import { type ReactElement, type ReactNode, useRef, useState } from "react";
import { StarButton } from "#renderer/features/favorites/star.tsx";
import { type Favorite, sameModel, useFavoriteModels } from "./favorite-models.ts";
import { providerAppearance } from "./provider-appearance.ts";

const FAVORITES = "favorites";
const SHORTCUT_SLOTS = 9;
const DEFAULT_TRIGGER = <button type="button" className={pickerTrigger} />;

const slotShortcut = (slot: number) => ["Meta", String(slot)];

interface NamedModel {
  readonly provider: string;
  readonly name: string;
}

interface DefaultChoice {
  readonly label: string;
  readonly models: ReadonlyArray<NamedModel>;
  readonly onChoose: () => void;
}

interface Props {
  readonly providers: ReadonlyArray<AgentProvider>;
  readonly choice: ModelChoice | null;
  readonly onChoose: (choice: ModelChoice) => void;
  readonly defaultChoice?: DefaultChoice;
  readonly favoriteShortcuts?: boolean;
  readonly trigger?: ReactElement;
}

interface Entry {
  readonly choice: ModelChoice;
  readonly provider: AgentProvider;
  readonly model: AgentModel;
  readonly effort: AgentEffort | null;
}

const Mark = ({ provider, size = 16 }: { readonly provider: string; readonly size?: number }) => {
  const { icon, color } = providerAppearance(provider);
  return <Icon icon={icon} size={size} className={cn("shrink-0", color)} />;
};

const NamedModels = ({ models }: { readonly models: ReadonlyArray<NamedModel> }) => (
  <span className="flex items-center gap-3">
    {models.map(({ provider, name }) => (
      <span key={provider} className="flex items-center gap-1.5">
        <Mark provider={provider} size={14} />
        {name}
      </span>
    ))}
  </span>
);

const Row = ({
  selected,
  onClick,
  trailing,
  className,
  children,
}: {
  readonly selected: boolean;
  readonly onClick: () => void;
  readonly trailing?: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
}) => (
  <div
    className={cn(
      "group/row flex h-8 shrink-0 items-center rounded-md text-subtle highlighted:bg-neutral-subtle-hovered highlighted:text-default has-[>button[aria-pressed=true]]:text-default",
      className,
    )}
  >
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left focus-ring"
    >
      <Icon icon={Tick02Icon} size={14} className={cn("shrink-0", !selected && "invisible")} />
      {children}
    </button>
    {trailing ? <span className="flex shrink-0 items-center gap-2 pr-2">{trailing}</span> : null}
  </div>
);

const RailButton = ({
  label,
  pressed,
  onClick,
  children,
}: {
  readonly label: string;
  readonly pressed: boolean;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    aria-pressed={pressed}
    onClick={onClick}
    className="inline-flex size-control items-center justify-center rounded-full focus-ring highlighted:bg-neutral-subtle-hovered aria-pressed:bg-selected aria-pressed:highlighted:bg-selected-hovered"
  >
    {children}
  </button>
);

const entryOf = (provider: AgentProvider, model: AgentModel, effortId: string | null): Entry => {
  const effort = model.efforts.find(({ id }) => id === effortId) ?? null;
  return {
    choice: { provider: provider.id, model: model.id, effort: effort?.id ?? null },
    provider,
    model,
    effort,
  };
};

export const ModelPicker = ({
  providers,
  choice,
  onChoose,
  defaultChoice,
  favoriteShortcuts = false,
  trigger = DEFAULT_TRIGGER,
}: Props) => {
  const { favorites, isFavorite, toggle } = useFavoriteModels();
  const [browsing, setBrowsing] = useState<string>(FAVORITES);
  const [search, setSearch] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const [showLegacy, setShowLegacy] = useState(false);
  const [kept, setKept] = useState<ReadonlyArray<Favorite>>([]);

  const resolve = (list: ReadonlyArray<Favorite>) =>
    list.flatMap((favorite) => {
      const provider = providers.find(({ id }) => id === favorite.provider);
      const model = provider?.models.find(({ id }) => id === favorite.model);
      return provider && model ? [entryOf(provider, model, favorite.effort)] : [];
    });

  const starred = resolve(favorites);
  const withShortcuts = favoriteShortcuts ? starred.slice(0, SHORTCUT_SLOTS) : [];
  const slotOf = (entry: Entry) =>
    withShortcuts.findIndex(({ choice }) => sameModel(choice, entry.choice)) + 1;

  useShortcuts(
    withShortcuts.map((favorite, index) => ({
      shortcut: slotShortcut(index + 1),
      run: () => onChoose(favorite.choice),
    })),
  );

  const provider = providers.find(({ id }) => id === choice?.provider);
  const model = provider?.models.find(({ id }) => id === choice?.model);
  const initial = provider ?? providers[0];
  if (!initial) return null;

  const shownModels = choice
    ? [{ provider: choice.provider, name: model?.name ?? choice.model }]
    : (defaultChoice?.models ?? []);
  const effort = model?.efforts.find(({ id }) => id === choice?.effort);
  const shown = providers.find(({ id }) => id === browsing) ?? initial;
  const query = search.trim().toLowerCase();
  const matches = ({ name }: AgentModel) => name.toLowerCase().includes(query);
  const listed = shown.models.filter(
    (candidate) => matches(candidate) && (query !== "" || showLegacy || !candidate.legacy),
  );
  const hasLegacy = query === "" && shown.models.some((candidate) => candidate.legacy);

  const favoritesShown = resolve([
    ...kept,
    ...favorites.filter((favorite) => !kept.some((known) => sameModel(known, favorite))),
  ]);

  const star = (entry: Entry) => (
    <StarButton
      name={entry.model.name}
      starred={isFavorite(entry.choice)}
      onToggle={() => toggle(entry.choice, kept)}
      className="text-subtlest opacity-0 group-hover/row:opacity-100 highlighted:bg-neutral-hovered focus-visible:opacity-100 aria-pressed:opacity-100"
    />
  );

  return (
    <Popover
      onOpenChange={(open) => {
        if (!open) return;
        setBrowsing(starred.length > 0 ? FAVORITES : initial.id);
        setKept(favorites);
        setSearch("");
        setShowLegacy(false);
      }}
    >
      <PopoverTrigger render={trigger}>
        <NamedModels models={shownModels} />
        {effort ? <span className="text-subtlest">{effort.label}</span> : null}
        <Icon icon={ArrowDown01Icon} size={14} className="text-subtlest" />
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        aria-label="Model"
        initialFocus={searchInput}
        className="h-[min(24rem,var(--available-height))] w-[min(38rem,var(--available-width))] flex-row p-0"
      >
        <nav aria-label="Providers" className="flex flex-col gap-1 border-r border-default p-2">
          <RailButton
            label="Favorites"
            pressed={browsing === FAVORITES}
            onClick={() => setBrowsing(FAVORITES)}
          >
            <Icon icon={StarFilledIcon} size={18} className="text-favorite" />
          </RailButton>
          <div className="m-1 border-t border-default" />
          {providers.map(({ id, name }) => (
            <RailButton
              key={id}
              label={name}
              pressed={browsing !== FAVORITES && id === shown.id}
              onClick={() => {
                setBrowsing(id);
                setShowLegacy(false);
              }}
            >
              <Mark provider={id} size={18} />
            </RailButton>
          ))}
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          <label className="flex items-center gap-2 border-b border-default px-3 py-2.5 text-subtlest">
            <Icon icon={Search01Icon} size={14} />
            <input
              ref={searchInput}
              value={search}
              placeholder="Search models…"
              aria-label="Search models"
              onChange={(event) => setSearch(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-default outline-none placeholder:text-subtlest"
            />
          </label>
          <ScrollArea className="flex-1" contentClassName="flex flex-col gap-0.5 p-1.5">
            {defaultChoice && query === "" ? (
              <Row selected={choice === null} onClick={defaultChoice.onChoose}>
                <span className="truncate">{defaultChoice.label}</span>
                <span className="ml-auto shrink-0 text-sm text-subtlest">
                  <NamedModels models={defaultChoice.models} />
                </span>
              </Row>
            ) : null}
            {browsing === FAVORITES ? (
              <>
                {favoritesShown.map((entry) => {
                  const slot = slotOf(entry);
                  return matches(entry.model) ? (
                    <Row
                      key={`${entry.choice.provider}/${entry.choice.model}`}
                      selected={
                        entry.choice.provider === choice?.provider &&
                        entry.choice.model === choice.model &&
                        entry.choice.effort === choice.effort
                      }
                      onClick={() => onChoose(entry.choice)}
                      trailing={
                        <>
                          {star(entry)}
                          {slot > 0 ? <Kbd shortcut={slotShortcut(slot)} /> : null}
                        </>
                      }
                    >
                      <Mark provider={entry.provider.id} />
                      <span className="truncate">{entry.model.name}</span>
                      {entry.effort ? (
                        <span className="shrink-0 text-subtlest">{entry.effort.label}</span>
                      ) : null}
                    </Row>
                  ) : null;
                })}
                {favoritesShown.length === 0 ? (
                  <p className="px-2 py-1.5 text-sm text-subtlest">
                    Star a model to keep it here with its reasoning level.
                  </p>
                ) : null}
              </>
            ) : (
              <>
                {listed.map((candidate) => {
                  const entry = entryOf(shown, candidate, choice?.effort ?? null);
                  return (
                    <Row
                      key={candidate.id}
                      selected={shown.id === provider?.id && candidate.id === model?.id}
                      onClick={() => onChoose(entry.choice)}
                      trailing={star(entry)}
                      className={cn(candidate.legacy && "text-subtlest")}
                    >
                      <Mark provider={shown.id} />
                      <span className="truncate">{candidate.name}</span>
                    </Row>
                  );
                })}
                {hasLegacy ? (
                  <button
                    type="button"
                    aria-expanded={showLegacy}
                    onClick={() => setShowLegacy(!showLegacy)}
                    className="flex h-8 shrink-0 items-center gap-2 rounded-md px-2 text-sm text-subtlest focus-ring highlighted:bg-neutral-subtle-hovered highlighted:text-subtle"
                  >
                    <Icon
                      icon={ArrowRight01Icon}
                      size={14}
                      className={cn("transition-transform", showLegacy && "rotate-90")}
                    />
                    Older models
                  </button>
                ) : null}
                {listed.length === 0 && !hasLegacy ? (
                  <p className="px-2 py-1.5 text-sm text-subtlest">No models found</p>
                ) : null}
              </>
            )}
          </ScrollArea>
        </div>
        {choice && model ? (
          <div className="flex w-44 shrink-0 flex-col border-l border-default">
            <div className="flex items-baseline justify-between gap-2 border-b border-default px-3 py-2.5">
              <span className="text-subtle">Reasoning</span>
              <span className="truncate text-sm text-subtlest">{model.name}</span>
            </div>
            <ScrollArea className="flex-1" contentClassName="flex flex-col gap-0.5 p-1.5">
              {[null, ...model.efforts].map((level) => (
                <Row
                  key={level?.id ?? ""}
                  selected={choice.effort === (level?.id ?? null)}
                  onClick={() => onChoose({ ...choice, effort: level?.id ?? null })}
                >
                  {level?.label ?? "Default"}
                </Row>
              ))}
            </ScrollArea>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
};
