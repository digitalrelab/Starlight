import { useRender } from "@base-ui/react";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { Card } from "./card.tsx";
import { Collapsible } from "./collapsible.tsx";

const List = ({ className, ...props }: ComponentProps<"div">) => (
  <Card
    className={cn("flex flex-col overflow-hidden px-4 *:border-default *:not-first:border-t", className)}
    {...props}
  />
);

const Group = ({ title, children }: { readonly title: string; readonly children: ReactNode }) => (
  <section className="flex flex-col gap-2">
    <h2 className="px-4 font-medium text-subtle">{title}</h2>
    {children}
  </section>
);

const Panel = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={cn("-mx-4 p-4", className)} {...props} />
);

interface RootProps extends useRender.ComponentProps<"div"> {
  readonly compact?: boolean;
}

const Root = ({ compact = false, render, className, ...props }: RootProps) =>
  useRender({
    defaultTagName: "div",
    render,
    props: {
      ...props,
      className: cn(
        "flex items-center justify-between gap-6",
        compact ? "min-h-12 py-2" : "min-h-16 py-3",
        className,
      ),
    },
  });

const Trigger = ({ children, ...props }: ComponentProps<typeof Collapsible.Trigger>) => (
  <Root
    render={<Collapsible.Trigger {...props} />}
    className="w-full px-4 text-left transition-colors focus-visible:ring-inset focus-ring enabled:cursor-interactive enabled:hover:bg-neutral-subtle-hovered"
  >
    {children}
  </Root>
);

interface RevealProps {
  readonly open: boolean;
  readonly children: ReactNode;
}

const Reveal = ({ open, children }: RevealProps) => (
  <Collapsible.Root open={open} className="contents">
    <Collapsible.Panel className="-mx-4">
      <div className="mx-4 border-t border-default">{children}</div>
    </Collapsible.Panel>
  </Collapsible.Root>
);

const Main = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={cn("mr-auto flex min-w-0 items-center gap-3", className)} {...props} />
);

const Media = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={cn("flex shrink-0 items-center", className)} {...props} />
);

const Content = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={cn("flex min-w-0 flex-1 flex-col gap-0.5", className)} {...props} />
);

const Title = ({ htmlFor, ...props }: ComponentProps<"label">) =>
  htmlFor ? <label htmlFor={htmlFor} {...props} /> : <span {...props} />;

const Description = ({ className, ...props }: ComponentProps<"p">) => (
  <p className={cn("text-sm text-subtle", className)} {...props} />
);

export const Item = { Group, List, Panel, Root, Reveal, Main, Media, Content, Title, Trigger, Description };
