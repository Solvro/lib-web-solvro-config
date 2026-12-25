/** Runs every `run` step in the directory of an app which is not in the repository root. */
export const workingDirectoryCi = (directory: string) =>
  directory === ""
    ? ""
    : `
defaults:
  run:
    working-directory: "${directory}"
`;
