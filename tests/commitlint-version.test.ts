import * as fs from "node:fs";
import * as semver from "semver";
import { expect, it } from "vitest";

import { COMMITLINT_VERSION } from "../src/cli/install-commitlint";

it("requires a commitlint at least as new as config-conventional", () => {
  const { dependencies } = JSON.parse(
    fs.readFileSync("package.json", "utf8"),
  ) as { dependencies: Record<string, string> };
  const configRange = dependencies["@commitlint/config-conventional"];
  expect(
    semver.gte(
      semver.minVersion(COMMITLINT_VERSION)!,
      semver.minVersion(configRange)!,
    ),
    `raise COMMITLINT_VERSION in src/cli/install-commitlint.ts to ${configRange} or newer`,
  ).toBe(true);
});
