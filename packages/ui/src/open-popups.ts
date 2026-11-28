import { useEffectEvent, useLayoutEffect } from "react";

const openPopups = new Set<() => void>();

export const closePopups = () => {
  for (const close of openPopups) close();
};

export const OpenPopup = ({ close }: { readonly close: () => void }) => {
  const onClose = useEffectEvent(close);
  useLayoutEffect(() => {
    const entry = () => onClose();
    openPopups.add(entry);
    return () => {
      openPopups.delete(entry);
    };
  }, []);
  return null;
};
