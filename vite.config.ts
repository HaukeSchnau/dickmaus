import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: {
    ignorePatterns: ["dist/**", "mobile/**"],
    sortPackageJson: {},
  },
  lint: {
    ignorePatterns: [
      // Calder's own TypeScript project, with a tsconfig package this repository doesn't install.
      ".calder",
      "dist",
      // The Expo app checks itself, with its own dependencies.
      "mobile",
    ],
    plugins: ["eslint", "oxc", "typescript", "unicorn", "react"],
    categories: {
      correctness: "error",
    },
    rules: {
      "typescript/no-explicit-any": "error",
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  test: {
    passWithNoTests: true,
  },
});
