// without a version, the action takes it from packageManager in package.json
export const pnpmSetupCi = ({ pnpmVersion }: { pnpmVersion?: string } = {}) => {
  const versionInput =
    pnpmVersion === undefined
      ? ""
      : `
        with:
          version: ${pnpmVersion}`;

  return `
      - name: Setup pnpm
        uses: pnpm/action-setup@v6${versionInput}
`;
};
