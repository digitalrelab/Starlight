import { useRouter } from "@tanstack/react-router";

export const useCloseViewer = (onLeave: () => void) => {
  const { history } = useRouter();
  return () => {
    if (history.location.state.closesToPrevious) history.back();
    else onLeave();
  };
};
