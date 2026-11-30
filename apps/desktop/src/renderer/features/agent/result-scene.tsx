import {
  Alert02Icon,
  BrowserIcon,
  Calendar03Icon,
  Clock01Icon,
  Coins01Icon,
  CursorPointer01Icon,
  Download01Icon,
  File02Icon,
  FlashIcon,
  FloppyDiskIcon,
  Folder01Icon,
  Image01Icon,
  LeftToRightListBulletIcon,
  LockIcon,
  Mail01Icon,
  Message01Icon,
  PaintBoardIcon,
  Search01Icon,
  Settings01Icon,
  ShoppingCart01Icon,
  SmartPhone01Icon,
  TextIcon,
  UnavailableIcon,
  UserIcon,
} from "@hugeicons-pro/core-solid-rounded";
import { ArrowRight01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ResultIcon, ResultScene } from "@starlight/client";
import { cn, Icon, type IconProps } from "@starlight/ui";

const SCENE_ICON_SIZE = 28;

interface Look {
  readonly icon: IconProps["icon"];
  readonly color: string;
}

const LOOKS: Readonly<Record<ResultIcon, Look>> = {
  page: { icon: BrowserIcon, color: "text-accent-blue" },
  file: { icon: File02Icon, color: "text-accent-cyan" },
  folder: { icon: Folder01Icon, color: "text-accent-blue" },
  picture: { icon: Image01Icon, color: "text-accent-green" },
  message: { icon: Message01Icon, color: "text-accent-indigo" },
  email: { icon: Mail01Icon, color: "text-accent-indigo" },
  text: { icon: TextIcon, color: "text-accent-purple" },
  list: { icon: LeftToRightListBulletIcon, color: "text-accent-teal" },
  search: { icon: Search01Icon, color: "text-accent-cyan" },
  button: { icon: CursorPointer01Icon, color: "text-accent-purple" },
  phone: { icon: SmartPhone01Icon, color: "text-accent-teal" },
  person: { icon: UserIcon, color: "text-accent-pink" },
  time: { icon: Clock01Icon, color: "text-accent-orange" },
  calendar: { icon: Calendar03Icon, color: "text-accent-orange" },
  money: { icon: Coins01Icon, color: "text-accent-yellow" },
  cart: { icon: ShoppingCart01Icon, color: "text-accent-pink" },
  settings: { icon: Settings01Icon, color: "text-accent-gray" },
  design: { icon: PaintBoardIcon, color: "text-accent-magenta" },
  fast: { icon: FlashIcon, color: "text-accent-yellow" },
  save: { icon: FloppyDiskIcon, color: "text-accent-blue" },
  download: { icon: Download01Icon, color: "text-accent-blue" },
  lock: { icon: LockIcon, color: "text-accent-gray" },
  problem: { icon: Alert02Icon, color: "text-warning" },
  nothing: { icon: UnavailableIcon, color: "text-accent-gray" },
};

interface SceneProps {
  readonly scene: ResultScene;
  readonly label?: string;
}

const Scene = ({ scene: { icon, title, detail }, label }: SceneProps) => {
  const look = icon && LOOKS[icon];
  return (
    <div className="flex min-w-0 flex-col items-center gap-3 text-center wrap-anywhere">
      {label ? <span className="text-sm text-subtle">{label}</span> : null}
      {look ? (
        <span
          className={cn(
            "grid size-14 place-items-center rounded-xl border border-default bg-surface-raised shadow-xs",
            look.color,
          )}
        >
          <Icon icon={look.icon} size={SCENE_ICON_SIZE} />
        </span>
      ) : null}
      <span className="flex flex-col gap-0.5">
        <span className="font-medium text-balance">{title}</span>
        {detail ? <span className="text-balance text-subtle">{detail}</span> : null}
      </span>
    </div>
  );
};

interface Props {
  readonly scenes: ReadonlyArray<ResultScene>;
  readonly labels?: ReadonlyArray<string>;
}

export const ResultScenes = ({ scenes, labels }: Props) => (
  <figure className="@container p-4">
    <ol className="flex flex-col items-stretch gap-3 @md:flex-row">
      {scenes.map((scene, index) => (
        <li key={index} className="contents">
          {index > 0 ? (
            <Icon
              icon={ArrowRight01Icon}
              className="shrink-0 rotate-90 self-center text-subtlest @md:rotate-0"
            />
          ) : null}
          <div className="min-w-0 flex-1 basis-0 py-1">
            <Scene scene={scene} {...(labels?.[index] && { label: labels[index] })} />
          </div>
        </li>
      ))}
    </ol>
    <figcaption className="mt-3 text-center text-xs text-subtlest">
      Drawn from the agent’s description
    </figcaption>
  </figure>
);
