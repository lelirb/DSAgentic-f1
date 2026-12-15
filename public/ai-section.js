// Sección "Prueba tu DS con un agente real" de la página de resultados.
//
// Va debajo del puntaje. Solo aparece cuando el servidor dice que este sistema
// califica (puntaje y nivel suficientes) y que la IA está configurada; si no,
// no se muestra nada. La corrida empieza solo cuando la persona toca el botón,
// porque cada prueba gasta créditos de IA.
//
// report.js deja un <div id="ai-slot"> y llama a AgenticDSAiSection.mount(). El
// estado se guarda aquí, por boleto, para que cambiar de idioma no reinicie la
// prueba. Al recargar la página se consulta al servidor cómo va (sin gastar).
(function () {
  const TXT = {
    es: {
      badge: "CON IA",
      title: "Prueba tu DS con un agente real",
      lead: "Un agente de IA intenta armar una pantalla usando solo tu documentación. Te muestra qué logró y qué tuvo que inventar.",
      task: "La pantalla es un formulario de inicio de sesión. Tarda entre 1 y 3 minutos.",
      start: "Probar con el agente",
      checking: "Revisando si ya hay una prueba en curso…",
      running: "Está armando el formulario de inicio de sesión con tu documentación. Suele tardar entre 1 y 3 minutos.",
      elapsed: "Tiempo: {t}",
      outcome: { built: "Armó el formulario.", partial: "Armó el formulario, pero tuvo que inventar partes.", could_not_build: "No pudo armar el formulario con lo que documenta el sistema." },
      says: "En palabras del agente:",
      origin: { documented: "De la documentación", invented: "Inventado", unverified: "Sin comprobar" },
      unverifiedWhy: "El agente dijo que lo sacó de la documentación, pero la frase que citó no aparece en esa página.",
      unverifiedValueWhy: "La frase que citó sí está en la página, pero no menciona estos valores: {v}. Pueden ser inventados.",
      previewHead: "Cómo se vería",
      previewNote: "Vista aproximada: usa los valores que documenta el sistema (colores, espacios, tipografía), no su código real.",
      previewTitle: "Vista previa del formulario que armó el agente",
      codeHead: "El código que escribió", codeFw: "Tecnología: {fw}",
      partsHead: "De dónde salió cada parte", decision: "Qué hizo:", why: "Por qué:", source: "Fuente:",
      gapsHead: "Lo que le faltó a la documentación",
      pages: "Leyó {n} páginas del sistema.", model: "Modelo de IA: {m}.", extra: "{n} las trajo aparte porque no estaban entre las que leyó el evaluador.",
      cached: "Este resultado es de una prueba anterior con el mismo sitio (se guarda 24 horas para no gastar de más).",
      state: {
        LIMIT_DAY: "Se llegó al límite de pruebas con IA de hoy. Vuelve a intentarlo mañana.",
        LIMIT_VISITOR: "Ya usaste tus {limit} pruebas con IA de hoy. Vuelve a intentarlo mañana.",
        BUSY: "El agente con IA está ocupado con otra prueba. Intenta de nuevo en unos minutos.",
        EXPIRED: "Esta prueba venció. Vuelve a evaluar el sistema para intentarlo de nuevo.",
        NOT_CONFIGURED: "La prueba con IA todavía no está disponible en este sitio.",
        REFUSED: "La IA no quiso completar el encargo con este contenido.",
        TRUNCATED: "La respuesta de la IA se cortó antes de terminar.",
        FAILED: "La prueba con IA falló por un problema técnico. No es un resultado sobre el Design System.",
      },
      retry: "Intentar de nuevo", code: "código: {c}", http: "El servicio de IA respondió con el código {n}.",
      demoTask: "Esta es una demostración: el sitio de ejemplo no existe, así que aquí no trabaja la IA. El botón muestra un resultado de ejemplo para que veas cómo se ve la prueba.",
      demoStart: "Ver el resultado de ejemplo",
      demoBanner: "Resultado de ejemplo. No lo hizo la IA: está armado de antemano para mostrar cómo se ve la prueba con un sistema real.",
    },
    en: {
      badge: "AI",
      title: "Test your DS with a real agent",
      lead: "An AI agent tries to build a screen using only your documentation. It shows you what it achieved and what it had to make up.",
      task: "The screen is a sign-in form. It takes 1 to 3 minutes.",
      start: "Test with the agent",
      checking: "Checking whether a test is already running…",
      running: "It's building the sign-in form from your documentation. It usually takes 1 to 3 minutes.",
      elapsed: "Time: {t}",
      outcome: { built: "It built the form.", partial: "It built the form, but had to make up some parts.", could_not_build: "It couldn't build the form with what the system documents." },
      says: "In the agent's words:",
      origin: { documented: "From the docs", invented: "Made up", unverified: "Not verified" },
      unverifiedWhy: "The agent said it came from the documentation, but the passage it quoted isn't on that page.",
      unverifiedValueWhy: "The passage it quoted is on the page, but it doesn't mention these values: {v}. They may be made up.",
      previewHead: "How it would look",
      previewNote: "Approximate view: it uses the values the system documents (colors, spacing, type), not its real code.",
      previewTitle: "Preview of the form the agent built",
      codeHead: "The code it wrote", codeFw: "Technology: {fw}",
      partsHead: "Where each part came from", decision: "What it did:", why: "Why:", source: "Source:",
      gapsHead: "What the documentation was missing",
      pages: "It read {n} pages of the system.", model: "AI model: {m}.", extra: "It fetched {n} of them separately because the evaluator hadn't read them.",
      cached: "This result is from an earlier test of the same site (kept for 24 hours to avoid extra spending).",
      state: {
        LIMIT_DAY: "Today's limit of AI tests has been reached. Try again tomorrow.",
        LIMIT_VISITOR: "You've used your {limit} AI tests for today. Try again tomorrow.",
        BUSY: "The AI agent is busy with another test. Try again in a few minutes.",
        EXPIRED: "This test expired. Evaluate the system again to retry.",
        NOT_CONFIGURED: "The AI test isn't available on this site yet.",
        REFUSED: "The AI declined to complete the task with this content.",
        TRUNCATED: "The AI's answer was cut off before it finished.",
        FAILED: "The AI test failed because of a technical problem. It isn't a result about the Design System.",
      },
      retry: "Try again", code: "code: {c}", http: "The AI service answered with code {n}.",
      demoTask: "This is a demo: the example site doesn't exist, so no AI runs here. The button shows a sample result so you can see what the test looks like.",
      demoStart: "See the sample result",
      demoBanner: "Sample result. The AI didn't make it: it was prepared in advance to show what the test looks like with a real system.",
    },
  };

  // Resultado de ejemplo para las demos. El sitio de la demo no existe, así que
  // no se llama a la IA ni se gastan créditos: esto se muestra tal cual, marcado
  // como ejemplo. Los nombres de componentes y las citas son inventados.
  const PREVIEW = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;font-family:system-ui,sans-serif;background:#F7F8FA;color:#1B1F29;display:flex;justify-content:center;padding:28px}
form{background:#fff;border:1px solid #DCE0E8;border-radius:8px;padding:24px;width:300px}
h1{font-size:20px;margin:0 0 16px}label{display:block;font-size:14px;font-weight:600;margin:0 0 4px}
input{box-sizing:border-box;width:100%;padding:10px 12px;border:1px solid #9AA3B5;border-radius:6px;font-size:14px;margin:0 0 16px}
.err{color:#B42318;font-size:13px;margin:-12px 0 16px}
button{width:100%;padding:11px;border:0;border-radius:6px;background:#2F54EB;color:#fff;font-size:15px;font-weight:600}
a{display:block;text-align:center;margin-top:14px;color:#2F54EB;font-size:14px}
</style></head><body><form><h1>{h}</h1><label>{e}</label><input type="email" value="ana@correo"><p class="err">{err}</p>
<label>{p}</label><input type="password" value="12345678"><button type="button">{b}</button><a href="#">{f}</a></form></body></html>`;
  const CODE = `import { TextField, Button } from "{pkg}";

export function SignIn() {
  return (
    <form>
      <h1>{title}</h1>
      <TextField type="email" label="{email}" error="{error}" />
      <TextField type="password" label="{pass}" showToggle />
      <Button variant="primary" fullWidth>{btn}</Button>
      {/* {linkNote} */}
      <a href="{path}">{forgot}</a>
    </form>
  );
}`;
  function sample(l) {
    const es = l !== "en";
    const w = es
      ? { h: "Inicia sesión", e: "Correo electrónico", err: "Escribe un correo válido, por ejemplo ana@correo.com.", p: "Contraseña", b: "Ingresar", f: "¿Olvidaste tu contraseña?", linkNote: "El sistema no documenta un componente de enlace" }
      : { h: "Sign in", e: "Email", err: "Enter a valid email, for example ana@mail.com.", p: "Password", b: "Sign in", f: "Forgot your password?", linkNote: "The system doesn't document a link component" };
    const parts = es ? [
      { part: "Campo de correo", origin: "documented", decision: "Usé TextField con etiqueta visible y tipo email.", why: "La documentación pide etiqueta visible en todos los campos.", quote: "Usa siempre una etiqueta visible; el texto de ayuda dentro del campo no la reemplaza." },
      { part: "Campo de contraseña", origin: "documented", decision: "Usé TextField de tipo contraseña con botón para mostrar el texto.", why: "Así lo indica la página del componente.", quote: "En contraseñas, ofrece un botón para mostrar u ocultar lo escrito." },
      { part: "Botón Ingresar", origin: "documented", decision: "Un solo botón primario, de ancho completo.", why: "El sistema limita a una acción primaria por pantalla.", quote: "Usa una sola acción primaria por pantalla." },
      { part: "Mensaje de error", origin: "documented", decision: "El error va debajo del campo y dice cómo corregirlo.", why: "Sigue la guía de mensajes de error.", quote: "Muestra el error debajo del campo y explica cómo corregirlo." },
      { part: "Enlace «¿Olvidaste tu contraseña?»", origin: "invented", decision: "Usé un enlace común con el color de acción.", why: "No encontré un componente de enlace en la documentación." },
      { part: "Espacio entre campos", origin: "invented", decision: "Dejé 16 px entre un campo y otro.", why: "No encontré una regla de espaciado para formularios." },
      { part: "Color de fondo de la pantalla", origin: "unverified", unverified_reason: "value_not_in_quote", decision: "Usé #F7F8FA de fondo.", why: "Dijo que es el color de superficie del sistema.", claimed_quote: "Las superficies usan el token color.surface.default.", missing_values: ["#F7F8FA"] },
    ] : [
      { part: "Email field", origin: "documented", decision: "Used TextField with a visible label and email type.", why: "The docs require a visible label on every field.", quote: "Always use a visible label; hint text inside the field doesn't replace it." },
      { part: "Password field", origin: "documented", decision: "Used a password TextField with a button to show the text.", why: "The component page says so.", quote: "For passwords, offer a button to show or hide what was typed." },
      { part: "Sign in button", origin: "documented", decision: "A single full-width primary button.", why: "The system allows one primary action per screen.", quote: "Use only one primary action per screen." },
      { part: "Error message", origin: "documented", decision: "The error sits below the field and says how to fix it.", why: "It follows the error message guide.", quote: "Show the error below the field and explain how to fix it." },
      { part: "“Forgot your password?” link", origin: "invented", decision: "Used a plain link in the action color.", why: "I couldn't find a link component in the docs." },
      { part: "Space between fields", origin: "invented", decision: "Left 16 px between fields.", why: "I couldn't find a spacing rule for forms." },
      { part: "Screen background color", origin: "unverified", unverified_reason: "value_not_in_quote", decision: "Used #F7F8FA as the background.", why: "It said it's the system's surface color.", claimed_quote: "Surfaces use the color.surface.default token.", missing_values: ["#F7F8FA"] },
    ];
    const counts = { documented: 0, invented: 0, unverified: 0 };
    parts.forEach((p) => counts[p.origin]++);
    return {
      outcome: "partial",
      summary: es
        ? "Armé el formulario con los campos, el botón y los mensajes de error que documenta el sistema. Tuve que decidir por mi cuenta el enlace para recuperar la contraseña y el espacio entre campos."
        : "I built the form with the fields, button and error messages the system documents. I had to decide the password recovery link and the space between fields on my own.",
      counts, parts,
      preview_html: fmt(PREVIEW, w),
      framework: "React",
      usage_code: fmt(CODE, { pkg: es ? "@ejemplo/ds" : "@example/ds", path: es ? "/recuperar" : "/recover", title: w.h, email: w.e, error: w.err, pass: w.p, btn: w.b, forgot: w.f, linkNote: w.linkNote }),
      gaps: es
        ? ["No documenta un componente de enlace.", "No indica el espacio entre los campos de un formulario.", "No tiene un patrón de inicio de sesión."]
        : ["It doesn't document a link component.", "It doesn't say how much space to leave between form fields.", "It has no sign-in pattern."],
      pages_used: [{}, {}, {}, {}],
      extra_pages: [],
      sample: true,
    };
  }

  // Estados que tienen su propio mensaje; cualquier otro se muestra como falla técnica con su código.
  const KNOWN = ["NOT_CONFIGURED", "LIMIT_DAY", "LIMIT_VISITOR", "BUSY", "EXPIRED", "REFUSED", "TRUNCATED"];
  const TICKET_RE = /^[a-f0-9]{36}$/;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => (v && v[k] != null ? v[k] : ""));
  const safeHref = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : null);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clock = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

  const states = new Map(); // boleto -> { status, result, http_status, limit, started }
  let lang = "es";
  let current = null; // boleto que muestra la página ahora
  let tick = null;

  // Solo se muestra si el sistema califica y la IA está configurada.
  // En las demos que llegan al mínimo se usa la clave DEMO: no hay boleto ni IA.
  const DEMO = "demo";
  function ticketOf(stored) {
    const ab = stored && stored.ai_build;
    if (!ab || !ab.eligible) return null;
    if (stored.mode === "demo") return ab.demo === true ? DEMO : null;
    if (!ab.configured) return null;
    return typeof ab.ticket === "string" && TICKET_RE.test(ab.ticket) ? ab.ticket : null;
  }

  function partLine(p, A) {
    const href = safeHref(p.source_url);
    const valueGap = p.origin === "unverified" && p.unverified_reason === "value_not_in_quote";
    return `<li><div class="ais-pt"><span>${esc(p.part)}</span><span class="ais-chip ais-${esc(p.origin)}">${esc(A.origin[p.origin] || p.origin)}</span></div>
      ${p.decision ? `<p><b>${esc(A.decision)}</b> ${esc(p.decision)}</p>` : ""}
      ${p.why ? `<p><b>${esc(A.why)}</b> ${esc(p.why)}</p>` : ""}
      ${p.origin === "documented" && p.quote ? `<blockquote class="ais-cite">“${esc(p.quote)}”</blockquote>` : ""}
      ${valueGap ? `${p.claimed_quote ? `<blockquote class="ais-cite">“${esc(p.claimed_quote)}”</blockquote>` : ""}<p class="ais-muted">${esc(fmt(A.unverifiedValueWhy, { v: (p.missing_values || []).join(", ") }))}</p>` : ""}
      ${p.origin === "unverified" && !valueGap ? `<p class="ais-muted">${esc(A.unverifiedWhy)}</p>` : ""}
      ${href ? `<p class="ais-src">${esc(A.source)} <a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(href)}</a></p>` : ""}</li>`;
  }

  function body(st, A) {
    if (st.status === "CHECKING") return `<p class="ais-muted">${esc(A.checking)}</p>`;
    if (st.status === "READY") {
      const demo = current === DEMO;
      return `<p class="ais-muted">${esc(demo ? A.demoTask : A.task)}</p>
        <button type="button" class="ais-btn" id="ais-start">${esc(demo ? A.demoStart : A.start)}</button>`;
    }
    if (st.status === "STARTING" || st.status === "RUNNING") {
      return `<div class="ais-progress"><div class="ais-bar"><i></i></div>
        <div class="ais-pmeta"><span>${esc(A.running)}</span><span id="ais-elapsed">${esc(fmt(A.elapsed, { t: clock(Date.now() - (st.started || Date.now())) }))}</span></div></div>`;
    }
    if (st.status === "DONE" && st.result) {
      const r = current === DEMO ? sample(lang) : st.result, c = r.counts || {};
      const extra = (r.extra_pages || []).length;
      return `${current === DEMO ? `<p class="ais-note ais-sample">${esc(A.demoBanner)}</p>` : ""}<p class="ais-outcome ais-o-${esc(r.outcome)}">${esc(A.outcome[r.outcome] || "")}</p>
        ${r.summary ? `<div class="ais-says"><b>${esc(A.says)}</b>${esc(r.summary)}</div>` : ""}
        <div class="ais-counts">${["documented", "invented", "unverified"].map((k) => `<span class="ais-chip ais-${k}">${esc(A.origin[k])}: ${c[k] || 0}</span>`).join("")}</div>
        <h3>${esc(A.previewHead)}</h3>
        <iframe class="ais-preview" sandbox="" referrerpolicy="no-referrer" title="${esc(A.previewTitle)}" srcdoc="${esc(r.preview_html || "")}"></iframe>
        <p class="ais-muted">${esc(A.previewNote)}</p>
        <h3>${esc(A.codeHead)}</h3>
        ${r.framework ? `<p class="ais-muted">${esc(fmt(A.codeFw, { fw: r.framework }))}</p>` : ""}
        <pre class="ais-snip">${esc(r.usage_code || "")}</pre>
        <h3>${esc(A.partsHead)}</h3>
        <ul class="ais-parts">${(r.parts || []).map((p) => partLine(p, A)).join("")}</ul>
        ${(r.gaps || []).length ? `<h3>${esc(A.gapsHead)}</h3><ul class="ais-gaps">${r.gaps.map((g) => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}
        <p class="ais-muted ais-foot">${esc(fmt(A.pages, { n: (r.pages_used || []).length }))}${extra ? " " + esc(fmt(A.extra, { n: extra })) : ""}${r.model ? " " + esc(fmt(A.model, { m: r.model })) : ""}</p>
        ${r.cached ? `<p class="ais-note">${esc(A.cached)}</p>` : ""}`;
    }
    const known = KNOWN.includes(st.status);
    const msg = known ? fmt(A.state[st.status], { limit: st.limit }) : A.state.FAILED;
    return `<p class="ais-muted">${esc(msg)}${known ? "" : ` <span>(${esc(fmt(A.code, { c: st.status }))})</span>`}${Number.isInteger(st.http_status) ? ` <span>${esc(fmt(A.http, { n: st.http_status }))}</span>` : ""}</p>
      ${st.status === "BUSY" ? `<button type="button" class="ais-btn ais-btn-ghost" id="ais-retry">${esc(A.retry)}</button>` : ""}`;
  }

  function paint() {
    const slot = document.getElementById("ai-slot");
    if (!slot) return;
    const st = current && states.get(current);
    if (!st) { slot.innerHTML = ""; return; }
    const A = TXT[lang];
    const busy = st.status === "STARTING" || st.status === "RUNNING";
    slot.innerHTML = `<section class="ais" aria-labelledby="ais-h" aria-busy="${busy}">
      <div class="ais-head"><span class="ais-badge">${esc(A.badge)}</span><h2 id="ais-h">${esc(A.title)}</h2></div>
      <p class="ais-lead">${esc(A.lead)}</p>
      ${body(st, A)}
    </section>`;
    const go = document.getElementById("ais-start") || document.getElementById("ais-retry");
    if (go) go.addEventListener("click", () => run(current));
    clearInterval(tick);
    if (busy) {
      tick = setInterval(() => {
        const el = document.getElementById("ais-elapsed");
        const s = states.get(current);
        if (!el || !s || !(s.status === "STARTING" || s.status === "RUNNING")) return clearInterval(tick);
        el.textContent = fmt(TXT[lang].elapsed, { t: clock(Date.now() - s.started) });
      }, 1000);
    }
  }

  function set(ticket, patch) {
    const prev = states.get(ticket) || {};
    states.set(ticket, { started: prev.started, ...patch });
    if (ticket === current) paint();
  }

  async function poll(ticket) {
    const limit = Date.now() + 7 * 60000;
    let misses = 0;
    while (Date.now() < limit) {
      await sleep(3000);
      try {
        const r = await fetch("/api/ai-build?ticket=" + encodeURIComponent(ticket), { cache: "no-store" });
        if (!r.ok) { if (++misses > 5) return set(ticket, { status: "ERROR" }); continue; }
        misses = 0;
        const k = await r.json();
        if (k.status === "RUNNING") continue;
        if (k.status === "READY") return set(ticket, { status: "ERROR" });
        return set(ticket, k);
      } catch { if (++misses > 5) return set(ticket, { status: "NETWORK_ERROR" }); }
    }
    set(ticket, { status: "TIMEOUT" });
  }

  async function run(ticket) {
    const st = states.get(ticket);
    if (!st || st.status === "STARTING" || st.status === "RUNNING") return;
    if (ticket === DEMO) return set(DEMO, { status: "DONE", result: true });
    states.set(ticket, { status: "STARTING", started: Date.now() });
    if (ticket === current) paint();
    let j;
    try {
      const r = await fetch("/api/ai-build", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticket, lang }) });
      j = r.ok ? await r.json() : { status: "ERROR" };
    } catch { j = { status: "NETWORK" }; }
    if (j.status !== "RUNNING" && j.status !== "NETWORK") return set(ticket, j);
    set(ticket, { status: "RUNNING" });
    poll(ticket);
  }

  // Al volver a la página: pregunta cómo va el boleto, sin empezar nada.
  async function check(ticket) {
    let j;
    try {
      const r = await fetch("/api/ai-build?ticket=" + encodeURIComponent(ticket), { cache: "no-store" });
      j = r.ok ? await r.json() : { status: "READY" };
    } catch { j = { status: "READY" }; }
    if (j.status === "RUNNING") {
      set(ticket, { status: "RUNNING", started: Date.now() });
      poll(ticket);
    } else {
      set(ticket, j);
    }
  }

  function mount(stored, l) {
    lang = l === "en" ? "en" : "es";
    current = ticketOf(stored);
    if (current === DEMO && !states.has(DEMO)) {
      states.set(DEMO, { status: "READY" });
    } else if (current && !states.has(current)) {
      states.set(current, { status: "CHECKING" });
      check(current);
    }
    paint();
  }

  window.AgenticDSAiSection = { mount, _texts: TXT, _sample: sample };
})();
