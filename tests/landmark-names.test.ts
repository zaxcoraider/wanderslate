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

test("homeowner associations and road junctions are not landmarks", () => {
  for (const n of ["Synd Copro du 13 Quai Conti", "Syndicat Copropriété Rue Dauphine", "Condominio Via Roma", "Pom Mahakan Intersection", "Carrefour de Buci", "Bible Society"]) assert.match(n, ORGANISATION_NAME, n);
  for (const n of ["Pont des Arts", "Square Gabriel Pierné", "Conciergerie", "Copper Horse", "Syndney Tower", "Castel Santangelo", "Fushimi Inari Taisha"]) assert.doesNotMatch(n, ORGANISATION_NAME, n);
});

test("gyms are not landmarks, even when the map files them as temples", () => {
  for (const n of ["Inch by Inch the Body Temple", "Gold's Gym Colaba", "Fitness First"]) assert.match(n, ORGANISATION_NAME, n);
  for (const n of ["Man Mo Temple", "Shri Khadadevi Temple", "Gateway of India"]) assert.doesNotMatch(n, ORGANISATION_NAME, n);
});
