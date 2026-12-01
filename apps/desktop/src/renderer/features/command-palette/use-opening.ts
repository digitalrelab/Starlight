import { type LinkOptions, useNavigate, useRouter } from "@tanstack/react-router";

export const useOpening = () => {
  const navigate = useNavigate();
  const router = useRouter();
  return (link: LinkOptions) => ({
    prepare: () => router.preloadRoute(link),
    run: () => navigate(link),
  });
};
