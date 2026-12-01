import { type LinkOptions, useNavigate, useRouter } from "@tanstack/react-router";

export const useLinkActions = () => {
  const navigate = useNavigate();
  const router = useRouter();
  return (link: LinkOptions) => ({
    prepare: () => router.preloadRoute(link),
    run: () => navigate(link),
  });
};
