import * as semver from "semver";

import { getPackageVersion } from "../utils/get-package-info";

export const getSolvroConfigInstallTag = (version: string) =>
  semver.prerelease(version)?.[0] === "beta" ? "beta" : "latest";

export const cliVersion = getPackageVersion();
export const installTag = getSolvroConfigInstallTag(cliVersion.version ?? "");
export const installSpec = `@solvro/config@${installTag}`;
