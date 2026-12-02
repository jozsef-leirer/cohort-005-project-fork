import tseslint from "typescript-eslint";

// Only the rules CODING_STANDARDS.md documents. This config is deliberately
// not `tseslint.configs.recommended` — a rule lands here when the repo has
// written it down, so a lint error always cites a standard you can go read.
export default tseslint.config(
  {
    // ESLint does not read .gitignore, so build output and the scratch
    // worktrees agents leave behind have to be named here.
    ignores: [
      "build/",
      ".react-router/",
      ".claude/worktrees/",
      "drizzle/",
      "request-logger/",
    ],
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.base],
    rules: {
      // "Do not write `any`, and do not write `!`"
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
    },
  }
);
