import { expect, type Page } from "@playwright/test";

/** Collects Content-Security-Policy violations and uncaught page errors; call check() at the end of a test. */
export function watchPage(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (err) => problems.push(`page error: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error" && /Content Security Policy|Refused to/i.test(msg.text())) problems.push(`CSP: ${msg.text()}`);
  });
  return {
    check: () => expect(problems, problems.join("\n")).toEqual([]),
  };
}
