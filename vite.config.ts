import { readdirSync } from "node:fs";
import { defineConfig } from "vite-plus";
import type { OxlintOverride } from "vite-plus/lint";

const baseUiSubpaths = { group: ["@base-ui/react/*"], message: "Import from @base-ui/react." };
const parentPaths = { regex: "(^|/)\\.\\./", message: "Import through the package's # alias." };
const iconLibrary = {
  group: ["@hugeicons/**", "@hugeicons-pro/**"],
  message: "Import from @starlight/icons.",
};
const restrictedEverywhere = [baseUiSubpaths, parentPaths];
const manualMemoization = {
  name: "react",
  importNames: ["useMemo", "useCallback"],
  message: "The React Compiler memoizes.",
};

const platformRule = { message: "Check the platform only in platformFiles, behind a platform-neutral name." };
const platformImports = ["os", "process", "node:os", "node:process"].map((name) => ({
  name,
  importNames: ["platform"],
  ...platformRule,
}));
const platformProperties = [
  { property: "platform", ...platformRule },
  { property: "userAgentData", ...platformRule },
  { object: "navigator", property: "userAgent", ...platformRule },
];
const platformFiles = [
  "apps/desktop/src/main/clipboard-formats.ts",
  "apps/desktop/src/main/last-window.ts",
  "apps/desktop/src/preload/file-manager.ts",
  "apps/desktop/src/shared/window-controls-side.ts",
  "packages/host/src/adapters/by-platform.ts",
  "packages/host/src/adapters/process-tree/index.ts",
  "packages/keyboard/src/index.ts",
];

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

type ImportPattern = { readonly message: string } & (
  | { readonly group: string[] }
  | { readonly regex: string }
);

const restrictAllowingIconLibrary = (...patterns: ImportPattern[]): OxlintOverride["rules"] => ({
  "no-restricted-imports": [
    "error",
    { paths: [manualMemoization, ...platformImports], patterns: [...patterns, ...restrictedEverywhere] },
  ],
});

const restrict = (...patterns: ImportPattern[]) => restrictAllowingIconLibrary(...patterns, iconLibrary);

const packageBoundary = (...group: string[]) => ({ group, message: "Crosses a package boundary." });

const forbid = (...group: string[]) => restrict(packageBoundary(...group));

const rendererBoundary = packageBoundary(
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

const entryPoints = ["[^/]+$", "routes/"];

const higherLayers = (...paths: string[]) => ({
  regex: `^#renderer/(${paths.join("|")})`,
  message: "Import only from lower layers.",
});

const featureLayers = [
  ["diffs", "editor", "files", "history", "mcp", "messages", "navigation", "shell", "updates"],
  ["favorites", "filters", "notes", "projects", "pull-requests", "references", "repositories"],
  ["export", "inspector"],
  ["entry-actions"],
  ["selection"],
  ["settings", "viewer", "welcome", "worktrees"],
  ["browser", "git", "providers"],
  ["agent", "usage"],
  ["creation"],
  ["app", "command-palette"],
];

const layered = new Set(featureLayers.flat());
const unlayered = readdirSync(new URL("apps/desktop/src/renderer/features", import.meta.url)).filter(
  (name) => !name.startsWith(".") && !layered.has(name),
);
if (unlayered.length > 0) throw new Error(`Add to featureLayers: ${unlayered.join(", ")}`);

const featureBoundaries = featureLayers.flatMap((layer, depth): OxlintOverride[] => {
  const unreachable = featureLayers.slice(depth).flat();
  return layer.map((feature) => {
    const paths = unreachable.filter((name) => name !== feature).map((name) => `features/${name}/`);
    return {
      files: [`apps/desktop/src/renderer/features/${feature}/**`],
      rules: restrict(rendererBoundary, higherLayers(...entryPoints, ...paths)),
    };
  });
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
      "no-restricted-properties": ["error", ...platformProperties],
      ...restrict(),
    },
    overrides: [
      {
        files: ["packages/color/**", "packages/keyboard/**"],
        rules: forbid("@starlight/*", ...nonUi, "react"),
      },
      {
        files: ["packages/icons/**"],
        rules: restrictAllowingIconLibrary(packageBoundary("@starlight/*", ...nonUi)),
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
          "@starlight/icons",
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
        rules: forbid(
          "@starlight/client",
          "@starlight/icons",
          "@starlight/ui",
          "electron",
          "react",
          "@tanstack/*",
        ),
      },
      {
        files: ["packages/client/**"],
        rules: forbid(
          "@starlight/core",
          "@starlight/host",
          "@starlight/icons",
          "@starlight/ui",
          "@effect/*",
          "node:*",
          "electron",
          "react",
        ),
      },
      {
        files: ["packages/pdf-viewer/**"],
        rules: forbid("@starlight/*", "!@starlight/icons", "!@starlight/ui", ...nonUi),
      },
      {
        files: ["packages/markdown-syntax/**"],
        rules: forbid("@starlight/*", "react", "@codemirror/*", ...nonUi),
      },
      {
        files: ["packages/ui/**"],
        rules: forbid(
          "@starlight/*",
          "!@starlight/icons",
          "!@starlight/keyboard",
          "!@starlight/store",
          ...nonUi,
        ),
      },
      {
        files: ["packages/editor/**", "packages/store/**"],
        rules: forbid("@starlight/*", "!@starlight/store", ...nonUi),
      },
      {
        files: ["packages/markdown/**"],
        rules: forbid(
          "@starlight/*",
          "!@starlight/editor",
          "!@starlight/editor/*",
          "!@starlight/keyboard",
          "!@starlight/markdown-syntax",
          "!@starlight/store",
          ...nonUi,
        ),
      },
      {
        files: ["apps/desktop/src/main/**", "apps/desktop/src/preload/**"],
        rules: forbid(
          "@starlight/core",
          "@starlight/client",
          "@starlight/icons",
          "@starlight/ui",
          "react",
          "react-dom",
          "@tanstack/*",
        ),
      },
      {
        files: ["apps/desktop/src/renderer/**"],
        rules: restrict(rendererBoundary),
      },
      ...featureBoundaries,
      {
        files: ["apps/desktop/src/renderer/lib/**"],
        rules: restrict(rendererBoundary, higherLayers(...entryPoints, "features/")),
      },
      {
        files: ["apps/site/src/**"],
        rules: forbid("@starlight/*", "!@starlight/icons", "!@starlight/ui", ...nonUi),
      },
      {
        files: [
          "apps/desktop/src/renderer/**",
          "apps/site/src/**",
          "packages/icons/**",
          "packages/ui/**",
          "packages/editor/**",
          "packages/markdown/**",
          "packages/pdf-viewer/**",
          "packages/store/**",
        ],
        plugins: ["react"],
        rules: reactRules,
      },
      { files: platformFiles, rules: { "no-restricted-properties": "off" } },
    ],
  },
});
