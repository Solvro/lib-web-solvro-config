import type { PackageManagerConfig } from "../../constants";

export const nextJsCi = ({
  manager,
  directory = "",
}: {
  manager: PackageManagerConfig;
  directory?: string;
}) => `
      - name: Setup build cache
        uses: actions/cache@v6
        with:
          path: \${{ github.workspace }}/${directory && `${directory}/`}.next/cache
          key: \${{ runner.os }}-nextjs-\${{ hashFiles('**/${manager.lockfile}') }}-\${{ hashFiles('**/*.ts', '**/*.tsx') }}
          restore-keys: |
            \${{ runner.os }}-nextjs-\${{ hashFiles('**/${manager.lockfile}') }}-
`;
