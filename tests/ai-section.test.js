// Sección "Prueba tu DS con un agente real" en la página de resultados
// (public/ai-section.js): cuándo aparece, que no gaste corridas sola y que no
// pierda el resultado al cambiar de idioma.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = readFileSync(path.join(ROOT, "public/ai-section.js"), "utf-8");
const TICKET = "a".repeat(36);
const tick = () => new Promise((r) => setTimeout(r, 0));

function load(getStatus) {
  const slot = { innerHTML: "" };
  const calls = [];
  const ctx = {
    window: {},
    setTimeout, clearInterval, setInterval: () => 0,
    document: { getElementById: (id) => (id === "ai-slot" ? slot : null) },
    fetch: async (url, opts = {}) => {
      calls.push({ url, method: opts.method || "GET" });
      return { ok: true, json: async () => getStatus(url, opts) };
    },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  return { api: ctx.window.AgenticDSAiSection, slot, calls };
}
const stored = (ai_build, mode = "live") => ({ report: {}, mode, ai_build });
const offer = (o = {}) => ({ eligible: true, configured: true, ticket: TICKET, score: 30, min_score: 30, ...o });

test("no aparece si el puntaje no llega al mínimo", async () => {
  for (const reason of ["SCORE_BELOW", "NO_LEVEL", "NO_SCORE", "NO_PAGES", "DEMO"]) {
    const { api, slot, calls } = load(() => ({ status: "READY" }));
    api.mount(stored(offer({ eligible: false, reason, ticket: null })), "es");
    await tick();
    assert.equal(slot.innerHTML, "", reason);
    assert.equal(calls.length, 0, reason);
  }
});

test("no aparece sin IA configurada, en demos ni sin datos de la prueba", async () => {
  for (const s of [stored(offer({ configured: false })), stored(offer(), "demo"), stored(null), { report: {} }]) {
    const { api, slot } = load(() => ({ status: "READY" }));
    api.mount(s, "es");
    await tick();
    assert.equal(slot.innerHTML, "");
  }
});

test("si califica, muestra el título y el botón, sin empezar la prueba sola", async () => {
  const { api, slot, calls } = load(() => ({ status: "READY" }));
  api.mount(stored(offer()), "es");
  await tick(); await tick();
  assert.match(slot.innerHTML, /Prueba tu DS con un agente real/);
  assert.match(slot.innerHTML, /Un agente de IA intenta armar una pantalla usando solo tu documentación/);
  assert.match(slot.innerHTML, /id="ais-start"/);
  assert.ok(calls.every((c) => c.method === "GET"), "no debe pedir una corrida sin que la persona toque el botón");
});

test("al volver a la página muestra el resultado ya hecho y lo conserva al cambiar de idioma", async () => {
  const result = { outcome: "partial", counts: { documented: 2, invented: 2, unverified: 4 }, parts: [], gaps: [], pages_used: [1, 2], preview_html: "<p>x</p>", usage_code: "<Input/>" };
  let gets = 0;
  const { api, slot, calls } = load(() => { gets++; return { status: "DONE", result }; });
  api.mount(stored(offer()), "es");
  await tick(); await tick();
  assert.match(slot.innerHTML, /Armó el formulario, pero tuvo que inventar partes/);
  api.mount(stored(offer()), "en");
  await tick();
  assert.match(slot.innerHTML, /Test your DS with a real agent/);
  assert.match(slot.innerHTML, /had to make up some parts/);
  assert.equal(gets, 1, "cambiar de idioma no vuelve a consultar");
  assert.ok(calls.every((c) => c.method === "GET"));
});

test("el código del error de la IA se muestra y el texto escapa lo que viene del servidor", async () => {
  const { api, slot } = load(() => ({ status: "API_ERROR", http_status: 422 }));
  api.mount(stored(offer()), "es");
  await tick(); await tick();
  assert.match(slot.innerHTML, /El servicio de IA respondió con el código 422/);
  const evil = load(() => ({ status: "DONE", result: { outcome: "built", summary: "<img src=x onerror=alert(1)>", parts: [], counts: {} } }));
  evil.api.mount(stored(offer()), "es");
  await tick(); await tick();
  assert.ok(!evil.slot.innerHTML.includes("<img src=x"));
});

test("español e inglés tienen las mismas claves", () => {
  const { api } = load(() => ({}));
  const keys = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, p + k + ".") : [p + k])).sort();
  assert.deepEqual(keys(api._texts.es), keys(api._texts.en));
});

// Demos: el sitio de ejemplo no existe, así que el botón muestra un resultado de
// ejemplo ya armado, marcado como tal, sin llamar al servidor ni a la IA.
function loadWithButton() {
  const slot = { innerHTML: "" };
  const handlers = {};
  const calls = [];
  const ctx = {
    window: {}, setTimeout, clearInterval, setInterval: () => 0,
    document: {
      getElementById: (id) => {
        if (id === "ai-slot") return slot;
        if (id === "ais-start" && slot.innerHTML.includes('id="ais-start"')) return { addEventListener: (_, fn) => { handlers.start = fn; } };
        return null;
      },
    },
    fetch: async (url, opts = {}) => { calls.push({ url, method: opts.method || "GET" }); return { ok: true, json: async () => ({ status: "READY" }) }; },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  return { api: ctx.window.AgenticDSAiSection, slot, calls, handlers };
}
const demoOffer = (o = {}) => ({ eligible: true, demo: true, configured: false, ticket: null, score: 95, min_score: 30, ...o });

test("demo que llega al mínimo: muestra la sección y, al tocar, un resultado de ejemplo sin usar la IA", async () => {
  const { api, slot, calls, handlers } = loadWithButton();
  api.mount(stored(demoOffer(), "demo"), "es");
  await tick();
  assert.match(slot.innerHTML, /Prueba tu DS con un agente real/);
  assert.match(slot.innerHTML, /Ver el resultado de ejemplo/);
  assert.match(slot.innerHTML, /aquí no trabaja la IA/);
  handlers.start();
  await tick();
  assert.match(slot.innerHTML, /Resultado de ejemplo\. No lo hizo la IA/);
  assert.match(slot.innerHTML, /Armó el formulario, pero tuvo que inventar partes/);
  assert.match(slot.innerHTML, /De la documentación: 4/);
  api.mount(stored(demoOffer(), "demo"), "en");
  assert.match(slot.innerHTML, /Sample result\. The AI didn&#39;t make it/);
  assert.equal(calls.length, 0, "una demo nunca llama al servidor");
});

test("demo bajo el mínimo o sin marca de demo: no aparece", async () => {
  for (const ab of [demoOffer({ eligible: false, reason: "SCORE_BELOW" }), demoOffer({ demo: undefined })]) {
    const { api, slot, calls } = loadWithButton();
    api.mount(stored(ab, "demo"), "es");
    await tick();
    assert.equal(slot.innerHTML, "");
    assert.equal(calls.length, 0);
  }
});

test("el resultado de ejemplo existe en ES y EN y cuenta bien sus partes", () => {
  const { api } = loadWithButton();
  for (const l of ["es", "en"]) {
    const r = api._sample(l);
    assert.equal(r.parts.length, r.counts.documented + r.counts.invented + r.counts.unverified);
    assert.ok(!/\{(h|e|p|b|f|err|title|email|pass|btn|forgot|linkNote|pkg|path)\}/.test(r.preview_html + r.usage_code), `${l}: quedaron marcas sin reemplazar`);
  }
});
