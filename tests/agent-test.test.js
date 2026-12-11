// Agente de prueba: tareas, regla "no se pudo leer = no se pudo probar" y que
// nunca cambie el informe de la rúbrica. Correr con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { runAgentTest, resolveToken } from "../engine/src/agent/agentTest.js";
import { evaluate } from "../engine/src/evaluator/index.js";

const load = (name) => JSON.parse(readFileSync(new URL(`../engine/fixtures/qa/fixture_${name}.json`, import.meta.url), "utf-8"));
const byId = (r, id) => r.tasks.find((t) => t.id === id);

test("un sistema bien documentado: el agente completa todas las tareas", () => {
  const r = runAgentTest({ normalized: load("good") });
  assert.equal(r.verdict, "CAN_BUILD");
  assert.equal(r.summary.pass, r.summary.total);
  assert.equal(r.build.component, "Button");
  assert.equal(r.build.color_token.value, "#3B82F6");
});

test("un sistema pobre: el agente tendría que inventar", () => {
  const r = runAgentTest({ normalized: load("poor") });
  assert.equal(r.verdict, "WOULD_GUESS");
  assert.equal(byId(r, "configure").status, "FAIL");
});

test("tokens que no se pudieron leer: no se pudo probar, nunca FAIL", () => {
  const n = load("good");
  n.tokens = [];
  n.metadata = { ...(n.metadata || {}), tokens_status: "NOT_EVALUABLE" };
  assert.equal(byId(runAgentTest({ normalized: n }), "color_token").status, "NOT_TESTABLE");
  n.metadata.tokens_status = "NOT_FOUND";
  assert.equal(byId(runAgentTest({ normalized: n }), "color_token").status, "FAIL");
});

test("botón que existe pero no se pudo leer: no se pudo probar", () => {
  const n = load("good");
  n.components = [{ name: "Button", source: "https://x.test/components/button", evaluation_status: "NOT_EVALUABLE" }];
  const r = runAgentTest({ normalized: n });
  assert.equal(byId(r, "pick_button").status, "NOT_TESTABLE");
  assert.equal(byId(r, "configure").status, "NOT_TESTABLE");
});

test("ejemplo de código real tomado de la página del componente", () => {
  const n = load("good");
  const url = "https://x.test/components/button";
  n.components = [{ ...n.components[0], source: url, tabs_read: [url] }];
  const pages = [{ url, contentType: "text/html", body: "<h1>Button</h1><pre><code>import { Button } from '@x/ui';\n&lt;Button variant=\"primary\"&gt;Ok&lt;/Button&gt;</code></pre>" }];
  const r = runAgentTest({ normalized: n, crawlResult: { pages } });
  const t = byId(r, "code_example");
  assert.equal(t.status, "PASS");
  assert.match(t.detail.snippet, /Button/);
});

test("resuelve la cadena de alias de un token", () => {
  const tokens = [
    { name: "color.action.primary", type: "color", value: "{blue.500}" },
    { name: "blue.500", type: "color", value: "#3B82F6" },
  ];
  const r = resolveToken(tokens[0], tokens);
  assert.equal(r.resolved, true);
  assert.equal(r.value, "#3B82F6");
  assert.deepEqual(r.chain, ["color.action.primary", "blue.500"]);
});

test("el agente no modifica los datos ni el puntaje de la rúbrica", () => {
  const weights = JSON.parse(readFileSync(new URL("../engine/config/weights.json", import.meta.url)));
  const rules = JSON.parse(readFileSync(new URL("../engine/config/rules.json", import.meta.url)));
  for (const f of ["good", "partial", "poor", "not_evaluable"]) {
    const n = load(f);
    const before = JSON.stringify(evaluate(n, { weights, rules }));
    runAgentTest({ normalized: n });
    assert.equal(JSON.stringify(evaluate(n, { weights, rules })), before, f);
  }
});

test("la lista dice que hay componentes pero ninguno se leyó: no se pudo probar, nunca FAIL", () => {
  const n = load("good");
  n.components = [];
  n.patterns = [];
  n.metadata = { ...(n.metadata || {}), discovery: { method: "llms.txt", components_found: 7, probed: { llms_txt: "FOUND" } } };
  const r = runAgentTest({ normalized: n });
  assert.equal(byId(r, "catalog").status, "PASS");
  assert.equal(byId(r, "pick_button").status, "NOT_TESTABLE");
  assert.equal(byId(r, "form_pattern").status, "NOT_TESTABLE");
});

test("un 'valor' que es texto copiado de la página no cuenta como valor final del token", () => {
  const tokens = [{ name: "colorBrandBackground", category: "semantic", value: "Copy alias name Hover brand[80] brand[100] Copy alias name Pressed brand[70]" }];
  const r = resolveToken(tokens[0], tokens);
  assert.equal(r.resolved, false);
  assert.equal(r.value, null);
  const ok = resolveToken({ name: "x", value: "#0f62fe" }, []);
  assert.equal(ok.resolved, true);
});

test("si solo se leyó una muestra de la lista, no encontrar el campo de texto es 'no se pudo probar'", () => {
  const normalized = {
    components: [{ name: "Badges", source: "https://example.com/badges", usage: { when_to_use: "x" } }],
    tokens: [], patterns: [], access: {},
    metadata: { discovery: { method: "sitemap", components_found: 40 }, criteria: {} },
  };
  const out = runAgentTest({ normalized });
  const form = out.tasks.find((t) => t.id === "form_pattern");
  assert.equal(form.status, "NOT_TESTABLE");
  assert.equal(form.reason, "INPUT_NOT_IN_SAMPLE");
});
