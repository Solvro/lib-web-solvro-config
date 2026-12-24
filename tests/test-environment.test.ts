import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { execSimple } from "./utils/exec-simple";
import { TestEnvironment } from "./utils/test-environment";

describe("Test Environment Verification", () => {
  let testEnv: TestEnvironment;

  beforeAll(async () => {
    testEnv = new TestEnvironment("verification");
    await testEnv.setup();
  });

  afterAll(() => {
    testEnv?.cleanup();
  });

  it("should have built CLI available", () => {
    expect(testEnv.fileExists(testEnv.projectRoot, "dist/cli/index.js")).toBe(
      true,
    );
  });

  it("loads the packaged ESLint config from CommonJS and ESM", async () => {
    const cwd = await testEnv.createSimpleProject("eslint-exports");
    await testEnv.installSolvroConfig(cwd);
    testEnv.writeFile(cwd, ".gitignore", "node_modules/\n");
    testEnv.writeFile(cwd, "tsconfig.json", "{}\n");

    for (const [type, load] of [
      ["commonjs", 'const { solvro } = require("@solvro/config/eslint");'],
      ["module", 'import { solvro } from "@solvro/config/eslint";'],
    ]) {
      const { stdout } = await execSimple(
        process.execPath,
        [
          `--input-type=${type}`,
          "-e",
          `${load} solvro().then(config => console.log(config.length));`,
        ],
        { cwd },
      );
      expect(Number(stdout)).toBeGreaterThan(0);
    }
  });

  it("should be able to run CLI help command", async () => {
    const result = await testEnv.runSolvroConfigDirect(["--help"]);
    expect(result.success).toBe(true);
    expect(result.output).toContain("Solvro's engineering style guide setup");
  });

  it("should be able to run CLI version command", async () => {
    const result = await testEnv.runSolvroConfigDirect(["--version"]);
    expect(result.success).toBe(true);
    expect(result.output).toMatch(/^\d+\.\d+\.\d+/);
  });
});
