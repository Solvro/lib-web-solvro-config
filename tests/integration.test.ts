import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { getCurrentPackageManager } from "./utils/package-manager";
import { TestEnvironment } from "./utils/test-environment";

const expectGeneratedConfigToBeFormatted = async ({
  env,
  appPath,
  expectedGeneratedFiles,
}: {
  env: TestEnvironment;
  appPath: string;
  expectedGeneratedFiles: string[];
}) => {
  const missingFiles = expectedGeneratedFiles.filter(
    (filePath) => !env.fileExists(appPath, filePath),
  );
  expect(
    missingFiles,
    `Missing generated files:\n${missingFiles.join("\n")}`,
  ).toEqual([]);

  const generatedFilesThatExist = expectedGeneratedFiles.filter((filePath) =>
    env.fileExists(appPath, filePath),
  );
  const prettierCheckResult = await env.runPrettierCheckWithFallback(
    appPath,
    generatedFilesThatExist,
  );
  expect(prettierCheckResult.skipped, prettierCheckResult.output).toBe(false);
  expect(prettierCheckResult.success, prettierCheckResult.output).toBe(true);
};

const expectCommitlintHookToAllowMessage = async ({
  env,
  appPath,
  message,
}: {
  env: TestEnvironment;
  appPath: string;
  message: string;
}) => {
  env.writeFile(
    appPath,
    "commitlint-hook-test.txt",
    `commitlint hook test ${Date.now()}\n`,
  );
  const commitResult = await env.commitWithMessage(appPath, message);
  expect(commitResult.success, commitResult.output).toBe(true);
};

const expectCommitlintHookToRejectMessage = async ({
  env,
  appPath,
  message,
}: {
  env: TestEnvironment;
  appPath: string;
  message: string;
}) => {
  env.writeFile(
    appPath,
    "commitlint-hook-test-invalid.txt",
    `commitlint hook invalid test ${Date.now()}\n`,
  );
  const commitResult = await env.commitWithMessage(appPath, message);
  expect(commitResult.success, commitResult.output).toBe(false);
  expect(
    /subject-empty|type-empty|commit-msg script failed/i.test(
      commitResult.output,
    ),
    commitResult.output,
  ).toBe(true);
};

describe("Next.js Integration Tests", () => {
  let testEnv: TestEnvironment;
  const packageManager = getCurrentPackageManager();

  beforeEach(async () => {
    testEnv = new TestEnvironment("nextjs-integration");
  });

  afterEach(() => {
    testEnv?.cleanup();
  });

  test(`should create a Next.js app and install @solvro/config with ${packageManager.name}`, async () => {
    const env = testEnv;
    await env.setup();

    const appPath = await env.createNextjsApp("test-app");

    await env.installSolvroConfig(appPath);
    await env.initGitRepo(appPath);

    const output = await env.runSolvroConfig(appPath, ["--all", "--force"]);
    expect(output).toContain("Konfiguracja zakończona pomyślnie");

    await expectGeneratedConfigToBeFormatted({
      env,
      appPath,
      expectedGeneratedFiles: [
        "eslint.config.js",
        "package.json",
        ".github/workflows/ci.yml",
        ".github/dependabot.yml",
        ".commitlintrc.js",
      ],
    });

    const prettierResult = await env.runPrettier(appPath, true);
    expect(prettierResult.success).toBe(true);

    const eslintResult = await env.runESLint(appPath);
    expect(eslintResult.success).toBe(true);

    expect(env.fileExists(appPath, "eslint.config.js")).toBe(true);
    expect(env.hasPackageJsonField(appPath, "prettier")).toBe(true);
    expect(env.fileExists(appPath, "package.json")).toBe(true);
    expect(env.fileExists(appPath, "next.config.ts")).toBe(true);
    expect(env.readFile(appPath, ".github/workflows/ci.yml")).toContain(
      `node-version: ${process.versions.node}\n`,
    );

    const packageJson = env.readFile(appPath, "package.json");
    expect(packageJson).toContain("@solvro/config");

    const buildResult = await env.buildNextjsApp(appPath);
    expect(buildResult.success).toBe(true);
    expect(buildResult.output).toContain("Compiled successfully");

    const eslintConfig = env.readFile(appPath, "eslint.config.js");
    expect(eslintConfig).toContain("@solvro/config/eslint");
    expect(eslintConfig).toContain("solvro()");

    expect(packageJson).toContain('"prettier": "@solvro/config/prettier"');

    if (getCurrentPackageManager().name === "pnpm") {
      expect(env.readFile(appPath, ".prettierignore")).toContain(
        "pnpm-lock.yaml",
      );
    }
  });
});

describe("NestJS Integration Tests", () => {
  let testEnv: TestEnvironment;
  const packageManager = getCurrentPackageManager();

  beforeEach(async () => {
    testEnv = new TestEnvironment("nestjs-integration");
  });

  afterEach(() => {
    testEnv?.cleanup();
  });

  test(`should create a NestJS app and install @solvro/config with ${packageManager.name}`, async () => {
    const env = testEnv;
    await env.setup();

    const appPath = await env.createNestjsApp("test-app");

    await env.installSolvroConfig(appPath);
    await env.initGitRepo(appPath);

    const output = await env.runSolvroConfig(appPath, ["--all", "--force"]);
    expect(output).toContain("Konfiguracja zakończona pomyślnie");

    await expectGeneratedConfigToBeFormatted({
      env,
      appPath,
      expectedGeneratedFiles: [
        "eslint.config.mjs",
        "package.json",
        ".github/workflows/ci.yml",
        ".github/dependabot.yml",
        ".commitlintrc.js",
      ],
    });

    const prettierResult = await env.runPrettier(appPath, true);
    expect(prettierResult.success).toBe(true);

    const eslintResult = await env.runESLint(appPath);
    expect(eslintResult.success).toBe(true);

    expect(env.fileExists(appPath, "eslint.config.mjs")).toBe(true);
    expect(env.hasPackageJsonField(appPath, "prettier")).toBe(true);
    expect(env.fileExists(appPath, "package.json")).toBe(true);
    expect(env.fileExists(appPath, "tsconfig.json")).toBe(true);

    const packageJson = env.readFile(appPath, "package.json");
    expect(packageJson).toContain("@solvro/config");

    const buildResult = await env.buildNestjsApp(appPath);
    expect(buildResult.success).toBe(true);
    expect(env.fileExists(appPath, "dist/main.js")).toBe(true);

    const eslintConfig = env.readFile(appPath, "eslint.config.mjs");
    expect(eslintConfig).toContain("@solvro/config/eslint");
    expect(eslintConfig).toContain("solvro()");

    expect(packageJson).toContain('"prettier": "@solvro/config/prettier"');
  });

  test(`should update the default NestJS format script without warnings with ${packageManager.name}`, async () => {
    const env = testEnv;
    await env.setup();

    const appPath = await env.createNestjsApp("format-script-test-app");

    await env.installSolvroConfig(appPath);
    await env.initGitRepo(appPath);

    const output = await env.runSolvroConfig(appPath, ["--all", "--force"]);
    expect(output).toContain("Konfiguracja zakończona pomyślnie");
    expect(output).not.toContain(
      "Aktualizacja skryptu format została pominięta",
    );

    const packageJson = JSON.parse(env.readFile(appPath, "package.json")) as {
      scripts: Record<string, string>;
    };
    expect(packageJson.scripts.format).toBe("prettier --write .");
  });
});

describe("Vite Integration Tests", () => {
  let testEnv: TestEnvironment;
  const packageManager = getCurrentPackageManager();

  beforeEach(async () => {
    testEnv = new TestEnvironment("vite-integration");
  });

  afterEach(() => {
    testEnv?.cleanup();
  });

  test(`should create a Vite React app and install @solvro/config with ${packageManager.name}`, async () => {
    const env = testEnv;
    await env.setup();

    const appPath = await env.createViteApp("test-app-react", "react-ts");

    await env.installSolvroConfig(appPath);
    await env.initGitRepo(appPath);

    const output = await env.runSolvroConfig(appPath, ["--all", "--force"]);
    expect(output).toContain("Konfiguracja zakończona pomyślnie");

    await expectGeneratedConfigToBeFormatted({
      env,
      appPath,
      expectedGeneratedFiles: [
        "eslint.config.js",
        "package.json",
        ".github/workflows/ci.yml",
        ".github/dependabot.yml",
        ".commitlintrc.js",
      ],
    });

    const prettierResult = await env.runPrettier(appPath, true);
    expect(prettierResult.success).toBe(true);

    const eslintResult = await env.runESLint(appPath);
    expect(eslintResult.output).toContain("Filename is not in kebab case");

    expect(env.fileExists(appPath, "eslint.config.js")).toBe(true);
    expect(env.hasPackageJsonField(appPath, "prettier")).toBe(true);
    expect(env.fileExists(appPath, "package.json")).toBe(true);
    expect(env.fileExists(appPath, "vite.config.ts")).toBe(true);
    expect(env.fileExists(appPath, "index.html")).toBe(true);
    expect(env.fileExists(appPath, "src/App.tsx")).toBe(true);

    const packageJson = env.readFile(appPath, "package.json");
    expect(packageJson).toContain("@solvro/config");

    const buildResult = await env.buildViteApp(appPath);
    expect(buildResult.success).toBe(true);
    expect(buildResult.output).toContain("built in");

    const eslintConfig = env.readFile(appPath, "eslint.config.js");
    expect(eslintConfig).toContain("@solvro/config/eslint");
    expect(eslintConfig).toContain("solvro()");

    expect(packageJson).toContain('"prettier": "@solvro/config/prettier"');
  });
});

describe("Husky Integration Tests", () => {
  let env: TestEnvironment;
  let appPath: string;
  const packageManager = getCurrentPackageManager();

  beforeEach(async () => {
    env = new TestEnvironment("husky-integration");
    await env.setup();
    appPath = await env.createSimpleProject("husky-test-app");
    env.writeFile(appPath, ".gitignore", "node_modules/\n*.tgz\n");
    await env.installSolvroConfig(appPath);
    await env.initGitRepo(appPath);
  });

  afterEach(() => {
    env.cleanup();
  });

  test(`should validate commit messages without a test script with ${packageManager.name}`, async () => {
    const output = await env.runSolvroConfig(appPath, [
      "--commitlint",
      "--force",
    ]);
    expect(output).toContain("Konfiguracja zakończona pomyślnie");
    expect(output).not.toContain("Dodaj husky do skryptu prepare");

    await expectGeneratedConfigToBeFormatted({
      env,
      appPath,
      expectedGeneratedFiles: ["package.json", ".commitlintrc.js"],
    });

    expect(env.fileExists(appPath, ".husky/pre-commit")).toBe(false);

    await expectCommitlintHookToAllowMessage({
      env,
      appPath,
      message: "chore: test commit",
    });

    await expectCommitlintHookToRejectMessage({
      env,
      appPath,
      message: "invalid commit message",
    });
  });

  test("should initialize an existing Husky dependency and keep a custom prepare script", async () => {
    await env.installPackage(appPath, "husky", true);
    const manifest = JSON.parse(env.readFile(appPath, "package.json")) as {
      scripts: Record<string, string>;
    };
    manifest.scripts.prepare = "echo custom-prepare";
    env.writeFile(appPath, "package.json", JSON.stringify(manifest));
    expect(env.fileExists(appPath, ".husky")).toBe(false);

    const output = await env.runSolvroConfig(appPath, [
      "--commitlint",
      "--force",
    ]);

    expect(output).toContain("Dodaj husky do skryptu prepare");
    expect(JSON.parse(env.readFile(appPath, "package.json"))).toMatchObject({
      scripts: { prepare: "echo custom-prepare" },
    });
    await expectCommitlintHookToRejectMessage({
      env,
      appPath,
      message: "invalid commit message",
    });
  });

  test("should keep Husky and format staged files when lint-staged is already installed", async () => {
    await env.installPackage(appPath, "lint-staged", true);
    await env.runSolvroConfig(appPath, ["--prettier", "--force"]);

    expect(JSON.parse(env.readFile(appPath, "package.json"))).toMatchObject({
      devDependencies: { husky: expect.any(String) },
      scripts: { prepare: "husky || true" },
    });
    env.writeFile(appPath, "example.json", '{"ok":true}');
    const commit = await env.commitWithMessage(
      appPath,
      "chore: test formatting",
    );
    expect(commit.success, commit.output).toBe(true);
    expect(env.readFile(appPath, "example.json")).toContain('"ok": true');
  });
});
