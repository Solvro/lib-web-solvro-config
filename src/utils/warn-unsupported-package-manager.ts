import * as p from "@clack/prompts";
import c from "picocolors";

import { installSpec } from "../cli/get-solvro-config-install-tag";
import { BUG_TRACKER_URL } from "../constants";
import {
  PACKAGE_MANAGER_CONFIGS,
  SUPPORTED_PACKAGE_MANAGERS,
} from "../constants/package-managers";
import { formatLink } from "./format-link";

export const warnUnsupportedPackageManager = ({
  userAgent,
}: {
  userAgent: string | null;
}) => {
  const packageManager = userAgent ?? "<nieznany>";
  const warningMessage = `\
${c.red(c.bold(`⚠️  OSTRZEŻENIE: ${packageManager} nie jest obsługiwany ⚠️`))}

Próbujesz uruchomić ten skrypt ${c.yellow(packageManager)}-em, ale @solvro/config obecnie działa tylko z następującymi menedżerami pakietów:

${SUPPORTED_PACKAGE_MANAGERS.map((manager) => c.white(`- ${c.cyan(manager)}`)).join("\n")}

${c.white(`Chcesz, aby dodano wsparcie dla ${c.yellow(packageManager)}-a? Daj nam znać!`)}
${formatLink(BUG_TRACKER_URL)}

${c.white(`W międzyczasie użyj innego menedżera:`)}

${Object.values(PACKAGE_MANAGER_CONFIGS)
  .map((config) => c.cyan(`${config.downloadExecute} ${installSpec}`))
  .join(c.white("\nlub\n"))}`;

  p.cancel(warningMessage);
};
