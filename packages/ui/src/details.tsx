import { cn } from "cn";
import type { ReactNode } from "react";

const Root = ({ className, children }: { readonly className?: string; readonly children: ReactNode }) => (
  <dl className={cn("flex flex-col gap-3 select-text", className)}>{children}</dl>
);

const Row = ({ label, children }: { readonly label: string; readonly children: ReactNode }) => (
  <div className="flex gap-4">
    <dt className="w-[clamp(96px,36cqw,168px)] shrink-0 text-subtle">{label}</dt>
    <dd className="flex min-w-0 flex-1 flex-col">{children}</dd>
  </div>
);

export const Details = { Root, Row };
