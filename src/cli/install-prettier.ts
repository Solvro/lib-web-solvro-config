import * as p from "@clack/prompts";
import assert from "node:assert";
import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import path from "node:path";

import { projectRoot } from "../utils/git-root";
import { hasUserConfirmed } from "../utils/has-user-confirmed";
import { PackageJson } from "../utils/package-json";

const prettierConfigNames = [
  ".prettierrc.js",
  ".prettierrc.cjs",
  ".prettierrc.yaml",
  ".prettierrc.yml",
  ".prettierrc.json",
  ".prettierrc",
  "prettier.config.js",
  "prettier.config.mjs",
  "prettier.config.cjs",
  "prettier.config.ts",
  "prettier.config.mts",
  "prettier.config.cts",
];

const packageJson = new PackageJson();

/** Appends missing entries to .prettierignore, keeping whatever the user already has. */
const ensurePrettierIgnore = async (root: string, entry: string) => {
  const ignorePath = path.join(root, ".prettierignore");
  const content = existsSync(ignorePath)
    ? await fs.readFile(ignorePath, "utf8")
    : "";

  if (content.split("\n").some((line) => line.trim() === entry)) {
    return;
  }

  const separator = content === "" || content.endsWith("\n") ? "" : "\n";
  await fs.appendFile(ignorePath, `${separator}${entry}\n`);
  p.log.step(`Dodano ${entry} do .prettierignore.`);
};

export const installPrettier = async (isNonInteractive = false) => {
  const root = projectRoot();

  await packageJson.load();
  assert.ok(packageJson.json !== null);

  await packageJson.install("prettier", {
    dev: true,
    version: ">=3",
  });

  // Prettier already skips package-lock.json on its own, but not pnpm's lockfile
  if (packageJson.manager.name === "pnpm") {
    await ensurePrettierIgnore(root, packageJson.manager.lockfile);
  }

  const prettierConfig = prettierConfigNames.find((configName) =>
    existsSync(path.join(root, configName)),
  );

  const solvroPrettierPath = "@solvro/config/prettier";

  if (prettierConfig !== undefined || packageJson.json.prettier !== undefined) {
    if (packageJson.json.prettier === solvroPrettierPath) {
      p.log.warning("Konfiguracja Prettiera jest już ustawiona. Pomijam.");
      return;
    }

    if (isNonInteractive) {
      // In non-interactive mode, automatically overwrite existing config
      for (const configName of prettierConfigNames) {
        try {
          await fs.rm(path.join(root, configName));
        } catch {
          // Ignore missing files
        }
      }
    } else {
      const isConfirmed = await hasUserConfirmed({
        message: `Znaleziono konfigurację Prettiera. Czy chcesz ją nadpisać?`,
      });

      if (!isConfirmed) {
        p.cancel("Usuń konfiguracje Prettiera i spróbuj ponownie.");
        process.exit(1);
      }

      for (const configName of prettierConfigNames) {
        try {
          await fs.rm(path.join(root, configName));
        } catch {
          // Ignore missing files
        }
      }
    }
  }

  packageJson.json.prettier = solvroPrettierPath;

  await packageJson.save();

  p.log.step("Konfiguracja Prettiera została dodana.");
};
