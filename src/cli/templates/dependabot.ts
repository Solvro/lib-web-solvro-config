export const dependabot = (directory = "/") => `version: 2
updates:
  - package-ecosystem: "npm"
    directory: "${directory}"
    schedule:
      interval: "daily"
    allow:
      - dependency-name: "@solvro/config"
`;
