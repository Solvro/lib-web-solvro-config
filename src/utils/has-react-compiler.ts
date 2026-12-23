import { createJiti } from "jiti";
import { isPackageListedSync } from "local-pkg";
import { existsSync } from "node:fs";
import path from "node:path";

interface NextConfig {
  reactCompiler?: unknown;
  experimental?: { reactCompiler?: unknown };
}

const CONFIG_EXTENSIONS = ["js", "mjs", "cjs", "ts", "mts", "cts"];

export async function hasReactCompiler(
  isUsingNext: boolean,
  cwd = process.cwd(),
): Promise<boolean> {
  const setting = isUsingNext
    ? await getNextReactCompilerSetting(cwd)
    : undefined;
  return (
    setting ??
    (isPackageListedSync("babel-plugin-react-compiler", cwd) ||
      isPackageListedSync("react-compiler-runtime", cwd))
  );
}

async function getNextReactCompilerSetting(
  cwd: string,
): Promise<boolean | undefined> {
  const file = CONFIG_EXTENSIONS.map((extension) =>
    path.join(cwd, `next.config.${extension}`),
  ).find((candidate) => existsSync(candidate));

  if (file === undefined) {
    return undefined;
  }

  try {
    const loaded = await createJiti(cwd).import<
      | NextConfig
      | ((...arguments_: unknown[]) => Promise<NextConfig> | NextConfig)
    >(file, { default: true });
    const config =
      typeof loaded === "function"
        ? await loaded("phase-development-server", { defaultConfig: {} })
        : loaded;
    // `experimental.reactCompiler` is the pre-Next 16 location
    const setting = config.reactCompiler ?? config.experimental?.reactCompiler;
    return setting == null ? undefined : Boolean(setting);
  } catch {
    // an unloadable config must not break linting
    return undefined;
  }
}
