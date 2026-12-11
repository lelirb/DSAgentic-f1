// Agente de prueba (básico, sin IA de pago).
//
// Simula a un agente de código que recibe un encargo concreto: "arma un
// formulario de inicio de sesión con un botón principal usando este Design
// System". Recorre, en orden, las tareas que ese agente tendría que resolver y
// para cada una dice si lo logró con lo que el Design System publica.
//
// No cambia la rúbrica ni el puntaje: trabaja sobre lo que el evaluador ya leyó
// (los mismos datos normalizados y las mismas páginas), y su resultado va aparte.
//
// Regla de la dueña, igual que en el evaluador:
//   - página leída + lo encontró     -> PASS (o PARTIAL si falta una parte)
//   - página leída + no lo encontró  -> FAIL
//   - no se pudo leer donde estaría  -> NOT_TESTABLE (nunca FAIL)
import { extractCodeBlocks } from "../extractor/parseHtml.js";

export const AGENT_VERSION = "agent-0.1";

const BUTTON_RE = /\b(button|bot[oó]n)\b/i;
const INPUT_RE = /\b(text ?input|text ?field|input|text ?box|textfield|campo de texto)\b/i;
const FORM_PATTERN_RE = /\b(form|forms|field|fields|input|login|log in|sign ?in|formulario|campo)\b/i;
const ACTION_COLOR_RE = /(primary|action|interactive|brand|accent|button)/i;
const MAX_ALIAS_HOPS = 10;

function isReadable(c) {
  return c && c.evaluation_status !== "NOT_EVALUABLE";
}
function short(text, max = 220) {
  const s = String(text ?? "").replace(/\s+/g, " ").trim();
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}
function task(id, status, extra = {}) {
  return { id, status, reason: extra.reason || null, detail: extra.detail || {}, sources: (extra.sources || []).filter(Boolean).slice(0, 5) };
}

// Un valor es concreto si no es otra referencia ({color.blue.500}, var(--x), alias).
function isConcreteValue(v) {
  if (v === null || v === undefined || v === "") return false;
  const s = String(v).trim();
  if (/^\{.+\}$/.test(s)) return false;
  if (/^var\(/i.test(s)) return false;
  // Texto suelto copiado de la página (botones, etiquetas) no es un valor de token.
  if (s.length > 48 || s.split(/\s+/).length > 4) return false;
  return true;
}
function refName(v) {
  const s = String(v ?? "").trim();
  const m = /^\{(.+)\}$/.exec(s) || /^var\(\s*--([^,)]+)/i.exec(s);
  return m ? m[1].trim() : null;
}

// Sigue la cadena de alias de un token hasta un valor concreto.
export function resolveToken(token, tokens) {
  const byName = new Map(tokens.map((t) => [String(t.name).toLowerCase(), t]));
  const chain = [token.name];
  let cur = token;
  for (let hop = 0; hop < MAX_ALIAS_HOPS; hop++) {
    if (isConcreteValue(cur.value) && !refName(cur.value)) return { value: String(cur.value), chain, resolved: true };
    const next = cur.alias_of || refName(cur.value);
    if (!next) break;
    const nt = byName.get(String(next).toLowerCase()) || byName.get(String(next).replace(/\./g, "-").toLowerCase());
    chain.push(next);
    if (!nt) break;
    cur = nt;
  }
  return { value: null, chain, resolved: false };
}

function pageBodies(pages, urls) {
  const set = new Set(urls.filter(Boolean));
  return (pages || []).filter((p) => set.has(p.url) && typeof p.body === "string");
}

export function runAgentTest({ normalized, crawlResult = null } = {}) {
  const n = normalized || {};
  const components = Array.isArray(n.components) ? n.components : [];
  const tokens = Array.isArray(n.tokens) ? n.tokens : [];
  const patterns = Array.isArray(n.patterns) ? n.patterns : [];
  const manifests = Array.isArray(n.manifests) ? n.manifests : [];
  const access = n.access || {};
  const meta = n.metadata || {};
  const discovery = meta.discovery || null;
  const criteria = meta.criteria || {};
  const officials = (discovery && discovery.official_sources) || [];
  const externalCode = officials.some((o) => ["storybook", "repository", "package"].includes(o.kind));
  const pages = crawlResult ? crawlResult.pages || [] : null;
  const readable = components.filter(isReadable);
  // La lista del sitio (llms.txt, sitemap, menú) dice que hay componentes, pero
  // ninguna de sus páginas quedó leída: no hay base para decir que no existen.
  const listedButUnread = !readable.length && Boolean(discovery && Number(discovery.components_found) > 0);
  const tasks = [];

  // 1. Encontrar una puerta de entrada para agentes (llms.txt, AGENTS.md, MCP…).
  {
    const probed = discovery && discovery.probed ? discovery.probed.llms_txt : null;
    if (manifests.length || (access.agent_manifest && access.agent_manifest !== "NONE")) {
      tasks.push(task("entry_point", "PASS", {
        detail: { found: manifests.map((m) => m.type).filter(Boolean).slice(0, 4) },
        sources: manifests.map((m) => m.url),
      }));
    } else if (probed === "ABSENT" || (!discovery && access.agent_manifest === "NONE")) {
      tasks.push(task("entry_point", "FAIL", { reason: "NO_MANIFEST" }));
    } else {
      tasks.push(task("entry_point", "NOT_TESTABLE", { reason: "PROBE_INCONCLUSIVE" }));
    }
  }

  // 2. Ver la lista de componentes disponibles.
  {
    const listed = discovery && Number(discovery.components_found) > 0 && ["llms.txt", "sitemap", "navigation"].includes(discovery.method);
    if (listed) {
      tasks.push(task("catalog", "PASS", { detail: { count: discovery.components_found, method: discovery.method }, sources: [discovery.listing_url] }));
    } else if (!discovery && access.component_index === "COMPLETE") {
      tasks.push(task("catalog", "PASS", { detail: { count: components.length } }));
    } else if (readable.length) {
      tasks.push(task("catalog", "PARTIAL", { reason: "NO_LISTING", detail: { count: readable.length } }));
    } else if (components.length) {
      tasks.push(task("catalog", "NOT_TESTABLE", { reason: "COMPONENTS_UNREADABLE" }));
    } else {
      tasks.push(task("catalog", "FAIL", { reason: "NO_COMPONENTS" }));
    }
  }

  // 3. Elegir el componente Botón (lo que el encargo necesita).
  let chosen = null;
  {
    const button = components.find((c) => BUTTON_RE.test(c.name || "") && isReadable(c));
    const buttonUnreadable = components.find((c) => BUTTON_RE.test(c.name || "") && !isReadable(c));
    if (button) {
      chosen = button;
      tasks.push(task("pick_button", "PASS", { detail: { component: button.name }, sources: [button.source] }));
    } else if (buttonUnreadable) {
      chosen = readable[0] || null;
      tasks.push(task("pick_button", "NOT_TESTABLE", {
        reason: "BUTTON_UNREADABLE",
        detail: { component: buttonUnreadable.name, fallback: chosen ? chosen.name : null },
        sources: [buttonUnreadable.source],
      }));
    } else if (readable.length) {
      chosen = readable[0];
      tasks.push(task("pick_button", "PARTIAL", { reason: "BUTTON_NOT_IN_SAMPLE", detail: { fallback: chosen.name }, sources: [chosen.source] }));
    } else if (components.length || listedButUnread) {
      tasks.push(task("pick_button", "NOT_TESTABLE", { reason: components.length ? "COMPONENTS_UNREADABLE" : "COMPONENTS_NOT_READ", detail: { listed: discovery ? discovery.components_found : null } }));
    } else {
      tasks.push(task("pick_button", "FAIL", { reason: "NO_COMPONENTS" }));
    }
  }
  const componentTask = (id, fn) => {
    if (!chosen) return tasks.push(task(id, "NOT_TESTABLE", { reason: "NO_COMPONENT" }));
    tasks.push(fn(chosen));
  };
  const crit = (key) => criteria[key] && criteria[key].status === "NOT_EVALUABLE";

  // 4. Saber cuándo usarlo y cuándo no.
  componentTask("usage_rules", (c) => {
    const u = c.usage || {};
    const when = u.when_to_use || u.purpose || null;
    const whenNot = u.when_not_to_use || (u.restrictions && u.restrictions[0]) || null;
    const detail = { component: c.name, when: when ? short(when) : null, when_not: whenNot ? short(whenNot) : null };
    if (when && whenNot) return task("usage_rules", "PASS", { detail, sources: [c.source] });
    if (when || whenNot) return task("usage_rules", "PARTIAL", { reason: when ? "NO_WHEN_NOT" : "NO_WHEN", detail, sources: [c.source] });
    return task("usage_rules", "FAIL", { reason: "NO_USAGE", detail, sources: [c.source] });
  });

  // 5. Configurarlo: propiedades con tipo o valores, y variantes.
  let usableProps = [];
  componentTask("configure", (c) => {
    const props = c.props || [];
    usableProps = props.filter((p) => p.type || (p.allowed_values && p.allowed_values.length));
    const variants = (c.variants || []).map((v) => (typeof v === "string" ? v : v && v.name)).filter(Boolean);
    const detail = {
      component: c.name,
      props: usableProps.slice(0, 6).map((p) => ({ name: p.name, type: p.type || null, values: (p.allowed_values || []).slice(0, 6) })),
      prop_names_only: props.length - usableProps.length,
      variants: variants.slice(0, 8),
    };
    if (usableProps.length) return task("configure", "PASS", { detail, sources: [c.source] });
    if (props.length || variants.length) return task("configure", "PARTIAL", { reason: props.length ? "PROPS_WITHOUT_TYPES" : "VARIANTS_ONLY", detail, sources: [c.source] });
    if (crit("D3.props_documented") || externalCode) return task("configure", "NOT_TESTABLE", { reason: "API_IN_EXTERNAL_SOURCE", detail, sources: officials.map((o) => o.url) });
    return task("configure", "FAIL", { reason: "NO_API", detail, sources: [c.source] });
  });

  // 6. Copiar un ejemplo de código que use el componente.
  let snippet = null;
  componentTask("code_example", (c) => {
    const tabs = c.tabs_read && c.tabs_read.length ? c.tabs_read : [c.source];
    if (pages) {
      const blocks = [];
      for (const p of pageBodies(pages, tabs)) for (const b of extractCodeBlocks(p.body)) if (b && b.trim()) blocks.push({ code: b, url: p.url });
      const nameRe = new RegExp((c.name || "").split(/\s+/)[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const using = blocks.find((b) => c.name && nameRe.test(b.code));
      if (using) {
        snippet = short(using.code, 400);
        return task("code_example", "PASS", { detail: { component: c.name, snippet }, sources: [using.url] });
      }
      if (blocks.length) {
        snippet = short(blocks[0].code, 400);
        return task("code_example", "PARTIAL", { reason: "SNIPPET_DOESNT_NAME_COMPONENT", detail: { component: c.name, snippet }, sources: [blocks[0].url] });
      }
    } else if (c.code_examples_count > 0) {
      return task("code_example", "PASS", { detail: { component: c.name, count: c.code_examples_count }, sources: [c.source] });
    }
    if (externalCode) return task("code_example", "NOT_TESTABLE", { reason: "CODE_IN_EXTERNAL_SOURCE", detail: { component: c.name }, sources: officials.map((o) => o.url) });
    return task("code_example", "FAIL", { reason: "NO_CODE", detail: { component: c.name }, sources: tabs });
  });

  // 7. Encontrar las pautas de accesibilidad del componente.
  componentTask("accessibility", (c) => {
    if (c.accessibility) return task("accessibility", "PASS", { detail: { component: c.name }, sources: [c.accessibility.source || c.source] });
    return task("accessibility", "FAIL", { reason: "NO_A11Y", detail: { component: c.name }, sources: [c.source] });
  });

  // 8. Aplicar el color de acción con un token y resolver su valor final.
  let colorToken = null;
  {
    const status = meta.tokens_status || (tokens.length ? "FOUND" : "NOT_EVALUABLE");
    const colors = tokens.filter((t) => t.type === "color");
    if (!tokens.length) {
      tasks.push(task("color_token", status === "NOT_FOUND" ? "FAIL" : "NOT_TESTABLE", { reason: status === "NOT_FOUND" ? "NO_TOKENS" : "TOKENS_UNREADABLE" }));
    } else if (!colors.length) {
      tasks.push(task("color_token", "FAIL", { reason: "NO_COLOR_TOKENS", detail: { tokens: tokens.length } }));
    } else {
      const candidates = colors.filter((t) => ACTION_COLOR_RE.test(t.name));
      const ranked = [...candidates].sort((a, b) => (b.category === "semantic") - (a.category === "semantic"));
      const pick = ranked[0] || null;
      if (pick) {
        const r = resolveToken(pick, tokens);
        colorToken = { name: pick.name, value: r.value, chain: r.chain, semantic: pick.category === "semantic" || Boolean(pick.alias_of) };
        const detail = { token: pick.name, value: r.value, chain: r.chain, intent: pick.intent ? short(pick.intent, 160) : null };
        if (r.resolved) tasks.push(task("color_token", "PASS", { detail }));
        else tasks.push(task("color_token", "PARTIAL", { reason: "ALIAS_UNRESOLVED", detail }));
      } else {
        const r = resolveToken(colors[0], tokens);
        colorToken = { name: colors[0].name, value: r.value, chain: r.chain, semantic: false };
        tasks.push(task("color_token", "PARTIAL", { reason: "NO_ACTION_COLOR", detail: { token: colors[0].name, value: r.value, colors: colors.length } }));
      }
    }
  }

  // 9. Armar el formulario: patrón de formulario o, al menos, un campo de texto.
  {
    const pattern = patterns.find((p) => FORM_PATTERN_RE.test(p.name || ""));
    const input = readable.find((c) => INPUT_RE.test(c.name || ""));
    if (pattern) {
      tasks.push(task("form_pattern", "PASS", { detail: { pattern: pattern.name, components: (pattern.components || []).slice(0, 6) }, sources: [pattern.source] }));
    } else if (input) {
      tasks.push(task("form_pattern", "PARTIAL", { reason: "INPUT_WITHOUT_PATTERN", detail: { component: input.name }, sources: [input.source] }));
    } else if (crit("D5.documented_patterns")) {
      tasks.push(task("form_pattern", "NOT_TESTABLE", { reason: "PATTERNS_NOT_READ" }));
    } else if (listedButUnread || (components.length && !readable.length)) {
      tasks.push(task("form_pattern", "NOT_TESTABLE", { reason: "COMPONENTS_NOT_READ" }));
    } else if (discovery && Number(discovery.components_found) > readable.length) {
      // Solo se leyó una muestra de la lista: que el campo de texto no esté en la muestra no prueba que falte.
      tasks.push(task("form_pattern", "NOT_TESTABLE", { reason: "INPUT_NOT_IN_SAMPLE", detail: { read: readable.length, listed: Number(discovery.components_found) } }));
    } else {
      tasks.push(task("form_pattern", "FAIL", { reason: "NO_FORM_GUIDANCE" }));
    }
  }

  const summary = { pass: 0, partial: 0, fail: 0, not_testable: 0 };
  for (const t of tasks) summary[{ PASS: "pass", PARTIAL: "partial", FAIL: "fail", NOT_TESTABLE: "not_testable" }[t.status]]++;
  summary.tested = tasks.length - summary.not_testable;
  summary.total = tasks.length;

  // ¿Podría armar el encargo sin inventar? Solo si las tareas clave salieron bien.
  const KEY = ["pick_button", "configure", "code_example", "color_token"];
  const keyTasks = tasks.filter((t) => KEY.includes(t.id));
  let verdict = "CAN_BUILD";
  if (keyTasks.some((t) => t.status === "FAIL")) verdict = "WOULD_GUESS";
  else if (keyTasks.some((t) => t.status === "NOT_TESTABLE")) verdict = "UNVERIFIED";
  else if (keyTasks.some((t) => t.status === "PARTIAL")) verdict = "PARTIAL";
  const guesses = keyTasks.filter((t) => t.status === "FAIL" || t.status === "PARTIAL").map((t) => t.id);

  // Lo que el agente alcanzó a armar con lo que encontró.
  const build = chosen ? {
    component: chosen.name,
    source: chosen.source,
    props: usableProps.slice(0, 6).map((p) => ({ name: p.name, type: p.type || null, values: (p.allowed_values || []).slice(0, 6), default: p.default ?? null })),
    color_token: colorToken,
    code: snippet,
  } : null;

  // Páginas que solo se leyeron abriendo un navegador: un agente que no ejecuta
  // JavaScript no las vería. Es un aviso, no cambia el resultado de las tareas.
  const render = discovery && discovery.render ? discovery.render : null;
  const notes = [];
  if (render && render.used && render.rendered > 0) notes.push({ code: "NEEDED_BROWSER", count: render.rendered });

  return { version: AGENT_VERSION, goal: "login_form", tasks, summary, verdict, guesses, build, notes };
}
