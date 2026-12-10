import { Linter } from "eslint";
import { describe, expect, test } from "vitest";

import { javascript } from "../src/eslint/configs/javascript";

const rules = javascript().find(
  (c) => c.rules?.["no-restricted-syntax"],
)?.rules;

const lint = (code: string) =>
  new Linter().verify(code, {
    rules: { "no-restricted-syntax": rules?.["no-restricted-syntax"] },
  });

describe("string concatenation missed by prefer-template", () => {
  test.each([
    'q = (c ? "&" : "?") + q;',
    "q = q + (c ? '&' : 1);",
    'g((name ?? "anon") + id);',
  ])("reports %s", (code) => {
    expect(lint(code)).toHaveLength(1);
  });

  test.each(["g((c ? 1 : 2) + x);", 'g("a" + x);', 'g(c ? "a" : "b");'])(
    "ignores %s",
    (code) => {
      expect(lint(code)).toHaveLength(0);
    },
  );
});
