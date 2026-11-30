import {
  DOMAIN_OPTIONS,
  DEPTH_OPTIONS,
  analyzeInput,
  buildPrompt,
  depthLabel,
  domainLabel,
} from "./engine.js";
import { PRESETS } from "./presets.js";
import {
  clearApiConfig,
  loadApiConfig,
  requestRemotePrompt,
  saveApiConfig,
} from "./api.js";

const HISTORY_KEY = "promptforge.history.v1";
const MAX_HISTORY = 12;

const els = {
  form: document.querySelector("#generator"),
  idea: document.querySelector("#idea"),
  ideaCount: document.querySelector("#ideaCount"),
  detectHint: document.querySelector("#detectHint"),
  ideaError: document.querySelector("#ideaError"),
  presets: document.querySelector("#presets"),
  domainOptions: document.querySelector("#domainOptions"),
  depthOptions: document.querySelector("#depthOptions"),
  generateBtn: document.querySelector("#generateBtn"),
  generateLabel: document.querySelector("#generateBtn .btn-label"),
  output: document.querySelector("#promptOutput"),
  outputNote: document.querySelector("#outputNote"),
  promptStats: document.querySelector("#promptStats"),
  copyBtn: document.querySelector("#copyBtn"),
  clearOutputBtn: document.querySelector("#clearOutputBtn"),
  engineStatus: document.querySelector("#engineStatus"),
  liveStatus: document.querySelector("#liveStatus"),
  historyList: document.querySelector("#historyList"),
  historyEmpty: document.querySelector("#historyEmpty"),
  clearHistoryBtn: document.querySelector("#clearHistoryBtn"),
  apiEndpoint: document.querySelector("#apiEndpoint"),
  apiModel: document.querySelector("#apiModel"),
  apiKey: document.querySelector("#apiKey"),
  saveApiBtn: document.querySelector("#saveApiBtn"),
  clearApiBtn: document.querySelector("#clearApiBtn"),
  apiMessage: document.querySelector("#apiMessage"),
  apiState: document.querySelector("#apiState"),
};

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let generating = false;
let copyTimer = 0;
let clearHistoryArmed = false;
let clearHistoryTimer = 0;

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function getRadio(name) {
  return document.querySelector(`input[name="${name}"]:checked`)?.value ?? null;
}

function setRadio(name, value) {
  const input = document.querySelector(`input[name="${name}"][value="${value}"]`);
  if (input) input.checked = true;
}

function announce(message) {
  els.liveStatus.textContent = "";
  window.setTimeout(() => {
    els.liveStatus.textContent = message;
  }, 30);
}

function setEngine(state, text) {
  els.engineStatus.dataset.state = state;
  const label = els.engineStatus.querySelector(".pill-text");
  if (label) label.textContent = text;
}

function setApiMessage(message, tone = "") {
  els.apiMessage.textContent = message;
  els.apiMessage.className = `api-message${tone ? ` ${tone}` : ""}`;
}

function formatWhen(timestamp) {
  const then = Number(timestamp);
  if (!Number.isFinite(then)) return "saved";
  const diff = Date.now() - then;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return new Date(then).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function scrollToOutput() {
  if (!window.matchMedia("(max-width: 999px)").matches) return;
  const panel = els.output.closest(".output-panel");
  if (!panel) return;
  panel.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
}

/* ------------------------------------------------------------------ */
/* Controls and presets                                                */
/* ------------------------------------------------------------------ */

function renderControls() {
  for (const option of DOMAIN_OPTIONS) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "domain";
    input.value = option.id;
    input.checked = option.id === "auto";
    const text = document.createElement("span");
    text.textContent = option.label;
    label.append(input, text);
    els.domainOptions.append(label);
  }

  for (const option of DEPTH_OPTIONS) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "depth";
    input.value = option.id;
    input.checked = option.id === "standard";
    const card = document.createElement("span");
    card.className = "depth-card";
    const title = document.createElement("strong");
    title.textContent = option.label;
    const hint = document.createElement("small");
    hint.textContent = option.hint;
    card.append(title, hint);
    label.append(input, card);
    els.depthOptions.append(label);
  }
}

function renderPresets() {
  for (const preset of PRESETS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.dataset.presetId = preset.id;
    button.textContent = preset.label;
    els.presets.append(button);
  }
}

function updateIdeaCount() {
  const count = els.idea.value.length;
  els.ideaCount.textContent = count === 1 ? "1 character" : `${count.toLocaleString()} characters`;
}

function updateDetectHint() {
  const raw = els.idea.value.trim();
  if (!raw || getRadio("domain") !== "auto") {
    els.detectHint.textContent = "";
    return;
  }
  const analysis = analyzeInput(raw);
  const stack = analysis.tech.length ? ` · ${analysis.tech.slice(0, 3).join(", ")}` : "";
  els.detectHint.textContent = `Auto: ${analysis.label}${stack}`;
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

function showError(message) {
  els.ideaError.textContent = message;
  els.ideaError.hidden = false;
  els.idea.setAttribute("aria-invalid", "true");
  els.idea.classList.add("is-invalid");
}

function clearError() {
  els.ideaError.hidden = true;
  els.ideaError.textContent = "";
  els.idea.removeAttribute("aria-invalid");
  els.idea.classList.remove("is-invalid");
}

/* ------------------------------------------------------------------ */
/* Output state                                                        */
/* ------------------------------------------------------------------ */

function setOutputReady(ready) {
  els.copyBtn.disabled = !ready;
  els.clearOutputBtn.disabled = !ready;
}

function updateStats() {
  const text = els.output.value;
  if (!text.trim()) {
    els.promptStats.textContent = "Empty · 0 words";
    return;
  }
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const chars = text.length;
  const sections = (text.match(/^#\s/gm) || []).length;
  els.promptStats.textContent = `${sections} ${sections === 1 ? "section" : "sections"} · ${words.toLocaleString()} words · ${chars.toLocaleString()} chars`;
}

function setGenerating(on) {
  generating = on;
  els.generateBtn.disabled = on;
  els.generateLabel.textContent = on ? "Generating…" : "Generate prompt";
}

async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* Fall through to the legacy path. */
    }
  }
  const helper = document.createElement("textarea");
  helper.value = text;
  helper.setAttribute("readonly", "");
  helper.style.position = "fixed";
  helper.style.top = "-1000px";
  helper.style.opacity = "0";
  document.body.append(helper);
  helper.select();
  helper.setSelectionRange(0, helper.value.length);
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  helper.remove();
  return copied;
}

/* ------------------------------------------------------------------ */
/* History                                                             */
/* ------------------------------------------------------------------ */

function readHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.input === "string" &&
        typeof item.prompt === "string" &&
        typeof item.domain === "string" &&
        typeof item.depth === "string",
    );
  } catch {
    return [];
  }
}

function writeHistory(items) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    /* The generator still works when storage is unavailable. */
  }
}

function saveHistoryEntry(entry) {
  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: Date.now(),
    input: entry.input,
    prompt: entry.prompt,
    domain: entry.domain,
    depth: entry.depth,
  };
  const existing = readHistory().filter(
    (old) => !(old.input === item.input && old.domain === item.domain && old.depth === item.depth),
  );
  writeHistory([item, ...existing].slice(0, MAX_HISTORY));
  renderHistory();
}

function renderHistory() {
  const items = readHistory();
  els.historyList.replaceChildren();
  els.historyList.hidden = items.length === 0;
  els.historyEmpty.hidden = items.length > 0;
  els.clearHistoryBtn.disabled = items.length === 0;

  for (const item of items) {
    const li = document.createElement("li");
    li.className = "history-item";
    li.dataset.id = item.id;

    const main = document.createElement("div");
    main.className = "history-main";

    const meta = document.createElement("div");
    meta.className = "history-meta";
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = domainLabel(item.domain);
    const time = document.createElement("span");
    time.className = "time";
    time.textContent = formatWhen(item.at);
    meta.append(tag, time);

    const text = document.createElement("p");
    text.className = "history-text";
    text.textContent = item.input;

    main.append(meta, text);

    const load = document.createElement("button");
    load.type = "button";
    load.className = "btn btn-ghost btn-small";
    load.dataset.action = "load";
    load.textContent = "Load";
    load.setAttribute("aria-label", `Load the prompt saved ${formatWhen(item.at)}`);

    li.append(main, load);
    els.historyList.append(li);
  }
}

function restoreHistoryItem(id) {
  const item = readHistory().find((entry) => entry.id === id);
  if (!item) return;

  els.idea.value = item.input;
  setRadio("domain", item.domain);
  setRadio("depth", item.depth);
  els.output.value = item.prompt;

  updateIdeaCount();
  clearError();
  updateDetectHint();
  updateStats();
  setOutputReady(true);
  els.outputNote.textContent = `${domainLabel(item.domain)} · ${depthLabel(item.depth)} · loaded from history`;
  announce("Prompt loaded from history.");
  scrollToOutput();
}

function resetClearHistory() {
  clearHistoryArmed = false;
  window.clearTimeout(clearHistoryTimer);
  els.clearHistoryBtn.classList.remove("danger");
  els.clearHistoryBtn.textContent = "Clear history";
}

/* ------------------------------------------------------------------ */
/* Generation                                                          */
/* ------------------------------------------------------------------ */

async function generate({ scroll = false } = {}) {
  if (generating) return;

  const raw = els.idea.value.trim();
  if (!raw) {
    showError("Type your rough idea first — even one messy line is enough.");
    els.idea.focus();
    return;
  }
  if (raw.length < 6) {
    showError("Add a few more words so the prompt has something concrete to work with.");
    els.idea.focus();
    return;
  }

  clearError();
  setGenerating(true);

  const selectedDomain = getRadio("domain") ?? "auto";
  const depth = getRadio("depth") ?? "standard";
  const analysis = analyzeInput(raw);
  const domain = selectedDomain === "auto" ? analysis.domain : selectedDomain;
  const { prompt, meta } = buildPrompt({ input: raw, domain, depth });

  els.output.value = prompt;
  setOutputReady(true);
  updateStats();

  const baseNote = `${meta.label} · ${depthLabel(depth)}${selectedDomain === "auto" ? " · auto-detected" : ""}`;
  let finalNote = `${baseNote} · built on this device`;
  els.outputNote.textContent = finalNote;
  setEngine("local", "Local engine");

  const config = loadApiConfig();
  if (config.endpoint) {
    els.outputNote.textContent = `${baseNote} · refining with your endpoint…`;
    setEngine("busy", "Refining…");
    try {
      const refined = await requestRemotePrompt({
        draft: prompt,
        rawInput: raw,
        domainLabel: meta.label,
        depthLabel: depthLabel(depth),
        config,
      });
      els.output.value = refined;
      finalNote = `${baseNote} · refined by your API`;
      announce("Prompt refined by your endpoint.");
    } catch (error) {
      console.warn("Remote prompt refinement failed:", error);
      finalNote = `${baseNote} · local draft kept (API unavailable)`;
      announce("Endpoint unavailable — kept the locally generated prompt.");
    }
    setEngine("on", "API connected");
  }

  els.outputNote.textContent = finalNote;
  updateStats();
  saveHistoryEntry({ input: raw, prompt: els.output.value, domain: meta.domain, depth });
  setGenerating(false);

  if (scroll) scrollToOutput();
}

/* ------------------------------------------------------------------ */
/* API settings                                                        */
/* ------------------------------------------------------------------ */

function updateApiUi() {
  const config = loadApiConfig();
  const connected = Boolean(config.endpoint);
  els.apiState.dataset.state = connected ? "on" : "local";
  els.apiState.querySelector(".pill-text").textContent = connected ? "On" : "Optional";
  setEngine(connected ? "on" : "local", connected ? "API connected" : "Local engine");
}

function initApi() {
  const config = loadApiConfig();
  els.apiEndpoint.value = config.endpoint;
  els.apiModel.value = config.model;
  els.apiKey.value = config.apiKey;
  updateApiUi();
  setApiMessage(
    config.endpoint
      ? "Connected. Each generate call sends the local draft here for a rewrite."
      : "Optional. Without an endpoint, the local engine is used.",
    config.endpoint ? "ok" : "",
  );
}

function handleSaveApi() {
  const endpoint = els.apiEndpoint.value.trim();
  if (!endpoint) {
    setApiMessage("Enter an endpoint URL, or use Disconnect to clear the saved connection.", "error");
    els.apiEndpoint.focus();
    return;
  }

  let url;
  try {
    url = new URL(endpoint);
  } catch {
    setApiMessage("That endpoint is not a valid URL. Include http:// or https://.", "error");
    els.apiEndpoint.focus();
    return;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    setApiMessage("Use an http:// or https:// endpoint.", "error");
    els.apiEndpoint.focus();
    return;
  }

  saveApiConfig({
    endpoint: url.href,
    model: els.apiModel.value,
    apiKey: els.apiKey.value,
  });
  setApiMessage("Saved. The endpoint will refine your next prompt; failures fall back to the local draft.", "ok");
  updateApiUi();
}

function handleClearApi() {
  clearApiConfig();
  els.apiEndpoint.value = "";
  els.apiModel.value = "";
  els.apiKey.value = "";
  setApiMessage("Disconnected. The local engine will be used.", "ok");
  updateApiUi();
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

function bindEvents() {
  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    generate({ scroll: true });
  });

  els.idea.addEventListener("input", () => {
    updateIdeaCount();
    clearError();
    updateDetectHint();
  });

  els.domainOptions.addEventListener("change", () => {
    updateDetectHint();
    if (!generating && els.output.value.trim()) {
      els.outputNote.textContent = "Settings changed — generate again to apply the new domain.";
    }
  });

  els.depthOptions.addEventListener("change", () => {
    if (!generating && els.output.value.trim()) {
      els.outputNote.textContent = "Settings changed — generate again to apply the new depth.";
    }
  });

  els.presets.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-preset-id]");
    if (!button) return;
    const preset = PRESETS.find((entry) => entry.id === button.dataset.presetId);
    if (!preset) return;

    els.idea.value = preset.text;
    setRadio("domain", preset.domain);
    setRadio("depth", preset.depth);
    updateIdeaCount();
    clearError();
    updateDetectHint();
    generate({ scroll: true });
  });

  els.copyBtn.addEventListener("click", async () => {
    const text = els.output.value.trim();
    if (!text) return;

    const copied = await copyToClipboard(text);
    if (!copied) {
      announce("Copy failed — select the prompt and press Ctrl+C.");
      return;
    }

    els.copyBtn.textContent = "Copied!";
    els.copyBtn.classList.add("is-copied");
    announce("Prompt copied to clipboard.");

    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      els.copyBtn.textContent = "Copy prompt";
      els.copyBtn.classList.remove("is-copied");
    }, 1600);
  });

  els.clearOutputBtn.addEventListener("click", () => {
    els.output.value = "";
    updateStats();
    setOutputReady(false);
    els.outputNote.textContent = "Output cleared. Your input and history are untouched.";
    els.copyBtn.textContent = "Copy prompt";
    els.copyBtn.classList.remove("is-copied");
    announce("Output cleared.");
  });

  els.output.addEventListener("input", () => {
    updateStats();
    setOutputReady(Boolean(els.output.value.trim()));
  });

  els.historyList.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='load']");
    if (!button) return;
    const item = button.closest("li[data-id]");
    if (item) restoreHistoryItem(item.dataset.id);
  });

  els.clearHistoryBtn.addEventListener("click", () => {
    if (!clearHistoryArmed) {
      clearHistoryArmed = true;
      els.clearHistoryBtn.classList.add("danger");
      els.clearHistoryBtn.textContent = "Confirm clear";
      clearHistoryTimer = window.setTimeout(resetClearHistory, 4000);
      return;
    }
    writeHistory([]);
    resetClearHistory();
    renderHistory();
    announce("History cleared.");
  });

  els.saveApiBtn.addEventListener("click", handleSaveApi);
  els.clearApiBtn.addEventListener("click", handleClearApi);

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      generate({ scroll: true });
    }
  });
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

renderControls();
renderPresets();
updateIdeaCount();
updateDetectHint();
renderHistory();
initApi();
bindEvents();
