// Shared plumbing for every AI-generated content feature (Imposter
// categories, Crack the Code themes, Fact or Fake topics, Taboo
// categories, Fake Artist themes).
//
// The OpenAI call, the timeout, the error-code normalisation and the
// host-facing error copy all live here ONCE — each game's generator (in
// aiContent.js) just supplies a prompt and sanitises the JSON it gets
// back. Nothing here persists; callers stash results on room state.

import OpenAI from "openai";

// THE one place the OpenAI model is configured. Cheapest small model this
// account can use (checked against GET /v1/models, Dec 2026 — gpt-5-nano
// was retired and now 404s with `model_not_found`). Generating a short list
// is a trivial task, and party usage is real, so per-call cost matters.
// OPENAI_MODEL overrides it without a code change; GET /admin/ai-health
// reports whether it works.
export const MODEL = process.env.OPENAI_MODEL || "gpt-5.4-nano";

// Callers ask for "minimal" | "low"; gpt-5.4-class models dropped
// "minimal" (400 `unsupported_value`) and call the fastest setting "none".
const EFFORT_FOR_MODEL = { minimal: "none" };

// Hard ceiling on how long a host waits on the loading spinner before we
// give up and let them retry / fall back to built-in content.
export const REQUEST_TIMEOUT_MS = 12_000;

// Lazily created so the server still boots (and every other game still
// works) when OPENAI_API_KEY isn't set — only AI-content calls fail.
let client = null;

function getClient() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    const err = new Error("OPENAI_API_KEY is not set");
    err.code = "no_api_key";
    throw err;
  }
  if (!client) client = new OpenAI({ apiKey: key });
  return client;
}

// True if the server can generate AI content at all — used to hide these
// options client-side when there's no key rather than letting the host hit
// a guaranteed error.
export function aiContentAvailable() {
  return Boolean(process.env.OPENAI_API_KEY);
}

// Turn whatever the SDK threw into an Error with a small, stable `.code`.
// The key is never part of the message (OpenAI doesn't echo it, and we
// scrub anything key-shaped anyway).
function classifyOpenAIError(err) {
  const status = err?.status ?? err?.response?.status;
  const apiCode = err?.code ?? err?.error?.code ?? "";
  const msg = String(err?.message ?? "unknown error").replace(/sk-[\w-]{8,}/g, "sk-***");
  const tag = (code, text) => {
    const e = new Error(text);
    e.code = code;
    e.status = status;
    e.apiCode = apiCode || undefined;
    return e;
  };
  if (
    err?.name === "APIConnectionTimeoutError" ||
    err?.name === "AbortError" ||
    /tim(ed)? ?out/i.test(msg)
  ) {
    return tag("timeout", "OpenAI request timed out");
  }
  if (status === 401 || status === 403 || apiCode === "invalid_api_key") {
    return tag("invalid_key", `OpenAI rejected the API key (${status} ${apiCode})`);
  }
  if (apiCode === "insufficient_quota" || status === 402) {
    return tag("no_credit", `OpenAI account is out of credit (${status} ${apiCode})`);
  }
  if (status === 429) {
    return tag("rate_limit", `OpenAI rate limit hit (${status} ${apiCode})`);
  }
  if (
    apiCode === "model_not_found" ||
    status === 404 ||
    (status === 400 && /model/i.test(msg) && /(does not exist|not supported|deprecated)/i.test(msg))
  ) {
    return tag("model_unavailable", `OpenAI model "${MODEL}" is unavailable: ${msg}`);
  }
  if (err?.name === "APIConnectionError" || !status) {
    return tag("unreachable", `Couldn't connect to OpenAI: ${msg}`);
  }
  return tag("api_error", `OpenAI call failed (${status} ${apiCode}): ${msg}`);
}

// One JSON-mode chat completion. Returns the PARSED object, or throws an
// Error tagged with a small, stable `.code`:
//   "no_api_key" | "invalid_key" | "no_credit" | "rate_limit" |
//   "model_unavailable" | "timeout" | "unreachable" | "api_error" |
//   "bad_response"
// `maxRetries` is the SDK's own retry count; a caller with its own retry
// policy (the Alphabet Soup answer validator) passes 0 so `timeoutMs` is a
// real ceiling rather than a per-attempt one.
export async function callJSON({
  system,
  user,
  timeoutMs = REQUEST_TIMEOUT_MS,
  maxRetries = 1,
  reasoningEffort = "minimal", // fastest + cheapest; content generation is easy
}) {
  let completion;
  try {
    completion = await getClient().chat.completions.create(
      {
        model: MODEL,
        reasoning_effort: EFFORT_FOR_MODEL[reasoningEffort] ?? reasoningEffort,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      },
      { timeout: timeoutMs, maxRetries },
    );
  } catch (err) {
    if (err?.code === "no_api_key") throw err;
    throw classifyOpenAIError(err);
  }

  const content = completion?.choices?.[0]?.message?.content ?? "";
  try {
    return JSON.parse(content);
  } catch {
    const e = new Error("OpenAI returned non-JSON content");
    e.code = "bad_response";
    throw e;
  }
}

// Codes that mean "every call will fail the same way until the server is
// reconfigured" — answer checkers log these once rather than per answer.
export const AI_CONFIG_ERRORS = new Set(["no_api_key", "invalid_key", "no_credit", "model_unavailable"]);

// One tiny real call, for GET /admin/ai-health. Never includes the key.
export async function checkAiHealth() {
  const started = Date.now();
  const base = { model: MODEL, keyLoaded: aiContentAvailable() };
  try {
    const json = await callJSON({
      system: 'Reply with JSON only: {"ok": true}',
      user: "ping",
      timeoutMs: 10_000,
      maxRetries: 0,
    });
    return { ...base, ok: json?.ok === true, code: json?.ok === true ? null : "bad_response", latencyMs: Date.now() - started };
  } catch (err) {
    return {
      ...base,
      ok: false,
      code: err?.code ?? "api_error",
      status: err?.status ?? null,
      openaiCode: err?.apiCode ?? null,
      message: hostFacingAiError(err, "built-in content"),
      latencyMs: Date.now() - started,
    };
  }
}

// Throw a "bad_response" error — for a generator whose sanitised output
// didn't clear its own quality bar.
export function badResponse(message) {
  const e = new Error(message);
  e.code = "bad_response";
  throw e;
}

// Collapse whitespace, cap length, and Title-Case-ish the host's typed
// name for display (leave casing on words that already have caps, e.g.
// "NBA Teams", "90s Movies").
export function normalizeName(raw, maxLen = 40) {
  const collapsed = String(raw ?? "").replace(/\s+/g, " ").trim();
  return collapsed
    .slice(0, maxLen)
    .split(" ")
    .map((w) => (/[A-Z0-9]/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

// Trim + collapse whitespace + strip surrounding quotes/dashes from one
// short string the model returned.
export function cleanPhrase(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/\s+/g, " ")
    .replace(/^["'`\-–—\s]+|["'`\s]+$/g, "")
    .trim();
}

// Sanitise a raw string[] into a clean, de-duplicated word list.
// Case-insensitive dedupe; drops empties, over-long phrases, and anything
// with markup/newline residue.
export function sanitizeWordList(rawList, { max = 20, maxWords = 4 } = {}) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of rawList) {
    const word = cleanPhrase(entry);
    if (!word || word.length > 40) continue;
    if (word.split(" ").length > maxWords) continue;
    if (/[\n\r{}[\]<>]/.test(word)) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(word);
    if (out.length >= max) break;
  }
  return out;
}

// Map an aiShared/aiContent error `.code` to a short line the host sees on
// a game's setup screen. `fallback` names what to use instead, e.g.
// "a built-in category" or "the trivia bank".
export function hostFacingAiError(err, fallback = "built-in content") {
  switch (err?.code) {
    case "no_api_key":
      return `AI content isn't set up on the server right now — use ${fallback}.`;
    case "invalid_key":
      return `The server's OpenAI key was rejected (invalid or revoked) — the server owner needs to update it. Use ${fallback} for now.`;
    case "no_credit":
      return `The server's OpenAI account is out of credit — the server owner needs to add billing. Use ${fallback} for now.`;
    case "model_unavailable":
      return `The AI model this server uses isn't available anymore — the server owner needs to update it. Use ${fallback} for now.`;
    case "timeout":
      return `That took too long to generate. Try again, or use ${fallback}.`;
    case "rate_limit":
      return "The AI service is busy right now. Wait a moment and try again.";
    case "unreachable":
      return `The server couldn't reach the AI service. Try again, or use ${fallback}.`;
    case "bad_response":
      return `Couldn't build a good set for that one. Try a simpler or more common name.`;
    case "bad_name":
      return "Give it a clearer name and try again.";
    case "rejected":
      // The model judged the request unusable; the generator says why.
      return err.hostMessage ?? "Couldn't build a set for that one. Try a different name.";
    default:
      return `The AI service returned an error. Try again, or use ${fallback}.`;
  }
}
