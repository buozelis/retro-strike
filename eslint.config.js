import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "coverage/**", ".specify/**", "specs/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "max-lines": ["warn", { max: 300, skipBlankLines: true, skipComments: true }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { process: "readonly", console: "readonly" } },
  },
  {
    // Simulation and protocol must be deterministic and environment-free (constitution I).
    files: ["packages/shared/src/**/*.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        "Date",
        "performance",
        "window",
        "document",
        "navigator",
        "localStorage",
        "process",
        "setTimeout",
        "setInterval",
        "requestAnimationFrame",
      ],
      "no-restricted-properties": ["error", { object: "Math", property: "random" }],
    },
  },
);
