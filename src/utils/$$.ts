import type { ExecaScriptMethod } from "execa";

import { projectRoot } from "./git-root";

let cachedExeca: ExecaScriptMethod | null = null;

export const $$ = (async (...arguments_: Parameters<ExecaScriptMethod>) => {
  if (cachedExeca === null) {
    const { $ } = await import("execa");
    cachedExeca = $({
      cwd: projectRoot(),
      // one stream, so that an error appears where the command printed it
      all: true,
    });
  }
  return cachedExeca(...arguments_);
}) as ExecaScriptMethod;
