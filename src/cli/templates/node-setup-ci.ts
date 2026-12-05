import type { PackageManagerConfig } from "../../constants";
import { pnpmSetupCi } from "./pnpm-setup-ci";

export const nodeSetupCi = ({
  nodeVersion,
  manager,
  pnpmVersion,
}: {
  nodeVersion: string;
  manager: PackageManagerConfig;
  pnpmVersion?: string;
}) => `\
      - name: Checkout
        uses: actions/checkout@v7
        with:
          fetch-depth: 0
${manager.name === "pnpm" ? pnpmSetupCi({ pnpmVersion }) : ""}
      - name: Setup node
        uses: actions/setup-node@v7
        with:
          node-version: ${nodeVersion}
          cache: "${manager.name}"`;
