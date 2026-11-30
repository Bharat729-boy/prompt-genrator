/**
 * Optional remote refinement.
 *
 * The app works without this file doing anything. When the user saves an
 * endpoint in Advanced settings, the locally built prompt is sent there for a
 * rewrite; if anything fails, the UI keeps the local draft.
 *
 * Endpoint contract (OpenAI-compatible):
 *
 *   POST <endpoint>
 *   { "model": "...", "temperature": 0.4,
 *     "messages": [{ "role": "system", "content": "..." },
 *                  { "role": "user", "content": "..." }] }
 *
 * Accepted response shapes:
 *   { "choices": [{ "message": { "content": "..." } }] }
 *   { "prompt": "..." }  |  { "output": "..." }  |  { "text": "..." }
 *
 * A custom backend can read the same request body and return { prompt }.
 */

const CONFIG_KEY = "promptforge.api.v1";
const TIMEOUT_MS = 30000;

const SYSTEM_PROMPT = [
  "You are a principal prompt engineer.",
  "You receive a draft prompt and the requester's raw notes.",
  "Rewrite the draft into one copy-pasteable prompt that is clearer, more specific and more likely to produce an excellent answer.",
  "Keep every real requirement. Add a constraint or output expectation only when it is clearly implied by the notes.",
  "Never invent facts about the requester's project, data, audience or stack.",
  "Keep Markdown headings and numbered/bulleted structure.",
  "Return only the final prompt: no preface, no commentary, no code fences around the whole answer.",
].join(" ");

function cleanString(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function loadApiConfig() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}");
    return {
      endpoint: cleanString(parsed.endpoint),
      model: cleanString(parsed.model),
      apiKey: cleanString(parsed.apiKey),
    };
  } catch {
    return { endpoint: "", model: "", apiKey: "" };
  }
}

export function saveApiConfig(config) {
  const clean = {
    endpoint: cleanString(config.endpoint),
    model: cleanString(config.model),
    apiKey: cleanString(config.apiKey),
  };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(clean));
  return clean;
}

export function clearApiConfig() {
  try {
    localStorage.removeItem(CONFIG_KEY);
  } catch {
    /* Storage can be unavailable in strict privacy modes; the app still works. */
  }
}

function extractText(data) {
  if (!data || typeof data !== "object") return "";
  const choice = Array.isArray(data.choices) ? data.choices[0] : null;
  const candidates = [
    choice?.message?.content,
    choice?.text,
    data.prompt,
    data.output,
    data.text,
    data.content,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return "";
}

/**
 * Ask the configured endpoint for a refined prompt.
 * Rejects with a user-readable Error so the caller can fall back cleanly.
 */
export async function requestRemotePrompt({ draft, rawInput, domainLabel: domainName, depthLabel: depthName, config }) {
  if (!config?.endpoint) throw new Error("No endpoint configured");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({
        ...(config.model ? { model: config.model } : {}),
        temperature: 0.4,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              "Raw notes from the requester:",
              '"""',
              rawInput,
              '"""',
              "",
              `Target domain: ${domainName}`,
              `Requested depth: ${depthName}`,
              "",
              "Draft prompt to improve:",
              '"""',
              draft,
              '"""',
            ].join("\n"),
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Endpoint responded ${response.status}`);
    }

    let data = null;
    try {
      data = await response.json();
    } catch {
      throw new Error("Endpoint did not return JSON");
    }

    const text = extractText(data);
    if (!text) throw new Error("Endpoint returned no prompt text");
    return text;
  } catch (error) {
    if (error?.name === "AbortError") throw new Error("Request timed out");
    if (error instanceof TypeError) throw new Error("Network request failed");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
