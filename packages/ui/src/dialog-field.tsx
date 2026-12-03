import type { ReactNode } from "react";
import { Item } from "./item.tsx";

export interface DialogFieldProps {
  readonly icon: ReactNode;
  readonly label: string;
  readonly inputId?: string;
  readonly children: ReactNode;
}

export const DialogField = ({ icon, label, inputId, children }: DialogFieldProps) => (
  <div className="grid h-9 grid-cols-[1rem_3.75rem_minmax(0,1fr)] items-center gap-3">
    <div className="flex justify-center">{icon}</div>
    <Item.Title htmlFor={inputId} className="text-subtle">
      {label}
    </Item.Title>
    {children}
  </div>
);
