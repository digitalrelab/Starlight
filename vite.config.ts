import { readdirSync } from "node:fs";
import { defineConfig } from "vite-plus";
import type { OxlintOverride } from "vite-plus/lint";

const baseUiSubpaths = { group: ["@base-ui/react/*"], message: "Import from @base-ui/react." };
const parentPaths = { regex: "^\\.\\./", message: "Import through the package's # alias." };
const restrictedEverywhere = [baseUiSubpaths, parentPaths];

type ImportPattern = { readonly message: string } & (
  | { readonly group: string[] }
  | { readonly regex: string }
);
const manualMemoization = {
  name: "react",
  importNames: ["useMemo", "useCallback"],
  message: "The React Compiler memoizes.",
};

const reactRules: OxlintOverride["rules"] = {
  "react/capitalized-calls": "error",
  "react/error-boundaries": "error",
  "react/globals": "error",
  "react/hooks": "error",
  "react/immutability": "error",
  "react/invariant": "error",
  "react/memo-dependencies": "error",
  "react/preserve-manual-memoization": "error",
  "react/purity": "error",
  "react/refs": "error",
  "react/rule-suppression": "error",
  "react/set-state-in-effect": "error",
  "react/set-state-in-render": "error",
  "react/static-components": "error",
  "react/syntax": "error",
  "react/todo": "error",
  "react/unsupported-syntax": "error",
  "react/use-memo": "error",
  "react/void-use-memo": "error",
  "react/exhaustive-effect-dependencies": "error",
  "react/incompatible-library": "off",
};

const nonUi = ["effect", "effect/*", "@effect/*", "@tanstack/*", "node:*", "electron"];

const restrict = (...patterns: ImportPattern[]): OxlintOverride["rules"] => ({
  "no-restricted-imports": [
    "error",
    { paths: [manualMemoization], patterns: [...patterns, ...restrictedEverywhere] },
  ],
});

const packages = (...group: string[]): ImportPattern => ({ group, message: "Crosses a package boundary." });

const forbid = (...group: string[]) => restrict(packages(...group));

const rendererPackages = packages(
  "@starlight/contracts",
  "@starlight/core",
  "@starlight/host",
  "@starlight/host/*",
  "effect",
  "effect/*",
  "@effect/*",
  "node:*",
  "electron",
);

const featureLayers = [
  ["editor", "files", "history", "navigation", "shell", "updates"],
  ["favorites", "inspector", "projects", "references"],
  ["settings", "viewer", "welcome"],
  ["browser", "git", "providers"],
  ["agent", "usage"],
  ["creation"],
  ["app", "command-palette"],
];

const features = featureLayers.flat();
const unlayered = readdirSync(new URL("apps/desktop/src/renderer/features", import.meta.url)).filter(
  (name) => !name.startsWith(".") && !features.includes(name),
);
if (unlayered.length > 0) throw new Error(`Add to featureLayers: ${unlayered.join(", ")}`);

const featureBoundaries = featureLayers.flatMap((layer, depth): OxlintOverride[] => {
  const unreachable = featureLayers.slice(depth).flat();
  return layer.map((feature) => ({
    files: [`apps/desktop/src/renderer/features/${feature}/**`],
    rules: restrict(rendererPackages, {
      regex: `^#renderer/features/(${unreachable.filter((name) => name !== feature).join("|")})/`,
      message: "Import only from features in lower layers.",
    }),
  }));
});

export default defineConfig({
  fmt: {
    printWidth: 110,
    ignorePatterns: ["**/routeTree.gen.ts", "CHANGELOG.md"],
  },
  lint: {
    plugins: ["typescript", "unicorn", "oxc", "import"],
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: ["**/out/**", "**/routeTree.gen.ts"],
    rules: {
      "typescript/no-floating-promises": "error",
      "typescript/consistent-type-imports": "error",
      ...restrict(),
    },
    overrides: [
      {
        files: ["packages/color/**"],
        rules: forbid("@starlight/*", ...nonUi, "react"),
      },
      {
        files: ["packages/contracts/**"],
        rules: forbid(
          "@starlight/*",
          "!@starlight/color",
          "@effect/*",
          "node:*",
          "electron",
          "react",
          "react-dom",
          "@tanstack/*",
        ),
      },
      {
        files: ["packages/core/**"],
        rules: forbid(
          "@starlight/host",
          "@starlight/client",
          "@starlight/ui",
          "@effect/*",
          "node:*",
          "electron",
          "react",
          "@tanstack/*",
        ),
      },
      {
        files: ["packages/host/**"],
        rules: forbid("@starlight/client", "@starlight/ui", "electron", "react", "@tanstack/*"),
      },
      {
        files: ["packages/client/**"],
        rules: forbid(
          "@starlight/core",
          "@starlight/host",
          "@starlight/ui",
          "@effect/*",
          "node:*",
          "electron",
          "react",
        ),
      },
      {
        files: ["packages/pdf-viewer/**"],
        rules: forbid("@starlight/*", "!@starlight/ui", ...nonUi),
      },
      {
        files: ["packages/ui/**", "packages/editor/**"],
        rules: forbid("@starlight/*", ...nonUi),
      },
      {
        files: ["packages/markdown/**"],
        rules: forbid("@starlight/*", "!@starlight/editor", "!@starlight/editor/*", ...nonUi),
      },
      {
        files: ["apps/desktop/src/main/**", "apps/desktop/src/preload/**"],
        rules: forbid(
          "@starlight/core",
          "@starlight/client",
          "@starlight/ui",
          "react",
          "react-dom",
          "@tanstack/*",
        ),
      },
      {
        files: ["apps/desktop/src/renderer/**"],
        rules: restrict(rendererPackages),
      },
      ...featureBoundaries,
      {
        files: ["apps/desktop/src/renderer/lib/**"],
        rules: restrict(rendererPackages, {
          regex: "^#renderer/(features|routes)/",
          message: "Crosses a layer boundary.",
        }),
      },
      {
        files: [
          "apps/desktop/src/renderer/**",
          "packages/ui/**",
          "packages/editor/**",
          "packages/markdown/**",
          "packages/pdf-viewer/**",
        ],
        plugins: ["react"],
        rules: reactRules,
      },
    ],
  },
});
