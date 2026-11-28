export const TrustNotice = ({ purpose }: { readonly purpose: string }) => (
  <p className="text-sm text-subtle">
    Trust this repository to {purpose}. Starlight will run Git in it, which can run code from the repository’s
    settings, so only trust it if you know where it came from.
  </p>
);
