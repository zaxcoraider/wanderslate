import assert from "node:assert/strict";
import { test } from "node:test";
import { looksTransliterated, ORGANISATION_NAME, STREET_NAME } from "../src/lib/landmark-names";

test("pinyin organisation names are spotted, real landmark names are not", () => {
  for (const n of ["Baoguo Si Xianggang Fojiao Wenhua Xiehui", "Jiu Zuigaofayuan Waibu", "Lingjiu Shan Xianggang Fo Xuehui", "Jin Hui Ai Qun She Hui Fu Wu Chu"]) {
    assert.equal(looksTransliterated(n), true, n);
  }
  for (const n of ["Statue of Queen Victoria", "Lei Cheng Uk Han Tomb Museum", "Man Mo Temple", "Gateway of India", "Hong Kong Park", "Nijo Castle", "Old Wan Chai Post Office", "Fushimi Inari Taisha", "Kiyomizu-dera", "Yasaka Jinja", "Sanjusangen-do"]) {
    assert.equal(looksTransliterated(n), false, n);
  }
});

test("organisations and streets are spotted", () => {
  assert.ok(ORGANISATION_NAME.test("The Chinese Muslim Cultural and Fraternal Association"));
  assert.ok(ORGANISATION_NAME.test("Alliance Bible Seminary"));
  assert.ok(!ORGANISATION_NAME.test("St Johns Cathedral"));
  assert.ok(STREET_NAME.test("Hennessy Road"));
  assert.ok(!STREET_NAME.test("Nam Koo Terrace"));
});
