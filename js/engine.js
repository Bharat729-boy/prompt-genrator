/**
 * Prompt Forge — client-side prompt builder.
 *
 * Intent detection, stack/scope extraction and the structured prompt templates
 * all live here. The builder is deterministic and dependency-free so the app
 * works offline, with no API key and no backend.
 */

export const DOMAIN_LABELS = {
  auto: "Auto-Detect",
  website: "Website / App",
  code: "Coding & Debugging",
  learning: "Learning & Concepts",
  planning: "Planning & Strategy",
  content: "Content & Writing",
};

export const DOMAIN_OPTIONS = [
  { id: "auto", label: DOMAIN_LABELS.auto },
  { id: "website", label: DOMAIN_LABELS.website },
  { id: "code", label: DOMAIN_LABELS.code },
  { id: "learning", label: DOMAIN_LABELS.learning },
  { id: "planning", label: DOMAIN_LABELS.planning },
  { id: "content", label: DOMAIN_LABELS.content },
];

export const DEPTH_OPTIONS = [
  { id: "concise", label: "Concise", hint: "Tight, essential bullets" },
  { id: "standard", label: "Standard", hint: "Balanced, full sections" },
  { id: "deep", label: "Deep technical", hint: "Spec, edge cases, trade-offs" },
];

export function depthLabel(depth) {
  return DEPTH_OPTIONS.find((option) => option.id === depth)?.label ?? "Standard";
}

export function domainLabel(domain) {
  return DOMAIN_LABELS[domain] ?? DOMAIN_LABELS.website;
}

/* ------------------------------------------------------------------ */
/* Signal detection                                                    */
/* ------------------------------------------------------------------ */

const SIGNALS = {
  website: [
    ["landing page", 3],
    ["website", 2],
    ["web app", 3],
    ["webapp", 2],
    ["web page", 2],
    ["frontend", 2],
    ["front-end", 2],
    ["react", 2],
    ["tailwind", 2],
    ["css", 1],
    ["html", 1],
    ["responsive", 2],
    ["mobile first", 2],
    ["dashboard", 2],
    ["portfolio", 2],
    ["saas", 2],
    ["ecommerce", 2],
    ["e-commerce", 2],
    ["ui", 1],
    ["ux", 1],
    ["design", 1],
    ["glassmorphism", 2],
    ["dark mode", 1],
    ["navbar", 1],
    ["hero section", 2],
  ],
  code: [
    ["error", 3],
    ["bug", 3],
    ["debug", 3],
    ["debugging", 3],
    ["crash", 3],
    ["exception", 2],
    ["traceback", 2],
    ["stack trace", 3],
    ["not working", 2],
    ["fix", 1],
    ["refactor", 3],
    ["regression", 2],
    ["python", 2],
    ["javascript", 2],
    ["typescript", 2],
    ["sql", 2],
    ["api", 1],
    ["function", 1],
    ["test case", 2],
    ["compiler", 2],
    ["npm", 1],
    ["docker", 1],
    ["dependency", 1],
    ["kaam nahi", 2],
    ["error aata", 2],
  ],
  learning: [
    ["explain", 3],
    ["explanation", 2],
    ["difference between", 3],
    ["difference", 1],
    ["samjhao", 3],
    ["samjha", 2],
    ["samajhna", 2],
    ["seekhna", 2],
    ["concept", 2],
    ["how does", 2],
    ["how do", 1],
    ["why does", 2],
    ["what is", 2],
    ["what are", 2],
    ["understand", 2],
    ["beginner", 2],
    ["tutorial", 2],
    ["interview", 1],
    ["kya hota", 3],
    ["kaise kaam", 3],
    ["learning", 1],
    ["theory", 2],
    ["intuition", 2],
  ],
  planning: [
    ["roadmap", 4],
    ["plan", 2],
    ["strategy", 3],
    ["timeline", 3],
    ["schedule", 2],
    ["milestone", 2],
    ["study plan", 4],
    ["project plan", 3],
    ["week", 1],
    ["weeks", 1],
    ["month", 1],
    ["months", 1],
    ["budget", 2],
    ["prepare", 2],
    ["preparation", 2],
    ["goal", 1],
    ["habit", 2],
    ["priority", 1],
    ["sprint", 2],
  ],
  content: [
    ["blog", 3],
    ["write", 2],
    ["writing", 2],
    ["post", 2],
    ["linkedin", 3],
    ["email", 2],
    ["newsletter", 3],
    ["caption", 3],
    ["article", 3],
    ["script", 2],
    ["story", 2],
    ["headline", 2],
    ["seo", 2],
    ["copy", 2],
    ["ad copy", 3],
    ["likho", 3],
    ["likhna", 2],
    ["tone of voice", 2],
    ["audience", 1],
    ["pitch", 2],
    ["tagline", 2],
  ],
};

const TECH_PATTERNS = [
  ["Next.js", /\bnext\.?js\b/i],
  ["React Native", /\breact native\b/i],
  ["React", /\breact\b/i],
  ["Vue", /\bvue(\.js)?\b/i],
  ["Svelte", /\bsvelte(kit)?\b/i],
  ["Tailwind CSS", /\btailwind(\s?css)?\b/i],
  ["TypeScript", /\btypescript\b|\bts\b/i],
  ["JavaScript", /\bjavascript\b|(?<!\.)\bjs\b/i],
  ["Python", /\bpython\b/i],
  ["Django", /\bdjango\b/i],
  ["Flask", /\bflask\b/i],
  ["FastAPI", /\bfastapi\b/i],
  ["Node.js", /\bnode(\.?js)?\b/i],
  ["Express", /\bexpress(\.js)?\b/i],
  ["PostgreSQL", /\bpostgres(ql)?\b/i],
  ["MySQL", /\bmysql\b/i],
  ["SQLite", /\bsqlite\b/i],
  ["MongoDB", /\bmongo(db)?\b/i],
  ["Redis", /\bredis\b/i],
  ["GraphQL", /\bgraphql\b/i],
  ["REST", /\brest api\b|\brestful\b/i],
  ["Docker", /\bdocker\b/i],
  ["Kubernetes", /\bkubernetes\b|\bk8s\b/i],
  ["AWS", /\baws\b|\bamazon web services\b/i],
  ["Cloudflare", /\bcloudflare\b|\bworkers\b/i],
  ["Vite", /\bvite\b/i],
  ["Bun", /\bbun\b/i],
  ["Pandas", /\bpandas\b/i],
  ["NumPy", /\bnumpy\b/i],
  ["PyTorch", /\bpytorch\b/i],
  ["TensorFlow", /\btensorflow\b/i],
  ["Flutter", /\bflutter\b/i],
  ["Swift", /\bswift\b/i],
  ["Kotlin", /\bkotlin\b/i],
  ["Java", /\bjava\b/i],
  ["C++", /\bc\+\+\b/i],
  ["C#", /\bc#\b/i],
  ["Rust", /\brust\b/i],
  ["Figma", /\bfigma\b/i],
];

const STYLE_PATTERNS = [
  ["glassmorphism", /\bglass(morphism|y)?\b/i],
  ["dark theme", /\bdark( mode| theme)?\b/i],
  ["minimal", /\bminimal(ist)?\b/i],
  ["neon", /\bneon\b/i],
  ["brutalist", /\bbrutalist\b/i],
  ["pastel", /\bpastel\b/i],
  ["retro", /\bretro\b|\bvintage\b/i],
  ["elegant", /\belegant\b|\bluxur(y|ious)\b/i],
  ["playful", /\bplayful\b|\bfun\b/i],
  ["corporate", /\bcorporate\b|\bprofessional\b/i],
  ["futuristic", /\bfuturistic\b|\bsci-fi\b/i],
  ["monochrome", /\bmonochrome\b/i],
];

const HINGLISH_WORDS = [
  "hai", "hain", "hoga", "hogi", "karo", "karna", "karke", "karta", "karti", "karte",
  "kya", "kaise", "kaisa", "mujhe", "mera", "meri", "chahiye", "banao", "bana",
  "banana", "likho", "likhna", "samjhao", "samjha", "batao", "bata", "nahi", "nhi",
  "thoda", "accha", "acha", "lagta", "raha", "rahi", "mein", "aur", "kyun", "kyu",
  "jaldi", "dijiye", "kijiye", "hota", "hoti", "kuch", "bahut", "bohot", "zyada",
  "phir", "abhi", "waise", "dena", "dedo", "seekhna", "samajhna", "bhai", "yaar",
];

const HINGLISH_PATTERNS = HINGLISH_WORDS.map((word) => ({
  word,
  re: new RegExp(`(^|[^a-z])${word}(?=[^a-z]|$)`, "i"),
}));

const TIME_PATTERN = /\b(\d{1,2})\s*[-\s]?\s*(day|days|week|weeks|month|months|hour|hours|hr|hrs)\b/gi;

function hasKeyword(text, keyword) {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}(?=[^a-z0-9]|$)`, "i").test(text);
}

function uniqueMatches(text, patterns) {
  const found = [];
  for (const [name, re] of patterns) {
    if (re.test(text) && !found.includes(name)) found.push(name);
  }
  return found;
}

/**
 * Analyze raw notes: detect intent domain, mentioned technologies, visual
 * direction, stated timeframes and whether the text is mixed Hinglish.
 */
export function analyzeInput(raw) {
  const text = String(raw ?? "");
  const lower = text.toLowerCase();

  const scores = { website: 0, code: 0, learning: 0, planning: 0, content: 0 };
  for (const [domain, signals] of Object.entries(SIGNALS)) {
    for (const [keyword, weight] of signals) {
      if (hasKeyword(lower, keyword)) scores[domain] += weight;
    }
  }

  let domain = "website";
  let best = 0;
  for (const key of ["website", "code", "learning", "planning", "content"]) {
    if (scores[key] > best) {
      best = scores[key];
      domain = key;
    }
  }
  if (best === 0) {
    domain = /\b(how|why|what|explain|samjha|kaise)\b/i.test(text) ? "learning" : "website";
  }

  const tech = uniqueMatches(text, TECH_PATTERNS);
  const styles = uniqueMatches(text, STYLE_PATTERNS);
  const timeframes = [];
  for (const match of lower.matchAll(TIME_PATTERN)) {
    const normalized = `${match[1]} ${match[2].toLowerCase()}`;
    if (!timeframes.includes(normalized)) timeframes.push(normalized);
  }

  let hinglishHits = 0;
  for (const { re } of HINGLISH_PATTERNS) {
    if (re.test(lower)) hinglishHits += 1;
  }

  return {
    domain,
    label: domainLabel(domain),
    scores,
    tech,
    styles,
    timeframes,
    hinglish: hinglishHits >= 2,
  };
}

/* ------------------------------------------------------------------ */
/* Blueprints                                                          */
/* ------------------------------------------------------------------ */

function joinList(items) {
  const list = items.filter(Boolean);
  if (list.length === 0) return "";
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

const BLUEPRINTS = {
  website: {
    role: "senior product engineer and product designer who ships polished, accessible interfaces.",
    goal: "Deliver a complete, production-ready web interface that fulfils the request above — not a sketch, not a stub.",
    context: "The requester needs a usable interface they can run and review, not a description of one.",
    requirements: () => [
      "Ship the full implementation: semantic HTML structure, complete styling and working interaction logic. No Lorem ipsum, no TODO comments and no placeholder handlers.",
      "Design mobile-first and keep the layout intact at 360px, 768px and 1440px with no horizontal overflow.",
      "Build on a small design system: consistent spacing, a type scale, colour tokens and reusable components.",
      "Make every interactive element keyboard-accessible with visible focus states and meaningful accessible names.",
      "Cover empty, loading, success and error states for anything interactive.",
    ],
    deepRequirements: () => [
      "State the layout architecture in one short paragraph before writing code, then deliver the full file tree.",
      "Hold a practical non-functional bar: no layout shift, explicit image dimensions, and a `prefers-reduced-motion` fallback for animation.",
    ],
    tone: (info) => [
      `Visual direction: ${info.styles.length ? joinList(info.styles) : "clean, modern and high-contrast — match the mood described in the request"}.`,
      `Stack: ${info.tech.length ? joinList(info.tech.slice(0, 4)) : "pick the lightest modern approach that fits (React + Vite + Tailwind, or clean HTML/CSS/JS) and justify it in one line"}.`,
      "Writing: concise, confident UI copy that tells the user what to do next; no marketing filler.",
    ],
    constraints: (info) => [
      "Do not invent product facts, pricing, testimonials or statistics; label any sample content clearly as sample.",
      "Stay inside the requested scope — no unrequested pages, authentication, analytics or databases.",
      "Prefer native platform features over new dependencies and keep the dependency list short.",
      ...(info.styles.includes("glassmorphism")
        ? ["Provide a solid-background fallback for browsers that do not support `backdrop-filter`."]
        : []),
      "If two requirements conflict, choose the one that best serves the core goal and flag the trade-off.",
    ],
    deepConstraints: () => [
      "Target WCAG 2.1 AA for contrast, focus order and reduced motion.",
      "Call out anything that will break when content is longer than the mock-up (overlong titles, long lists, narrow phones).",
    ],
    output: () => [
      "Assumptions and design direction (max 5 bullets).",
      "The file tree for every file you deliver.",
      "Complete code for each file in its own fenced block, with the filename as the first line.",
      "Run/build commands and what the page should look like when it opens.",
      "Two or three sensible next steps that were deliberately not implemented.",
    ],
  },

  code: {
    role: "senior software engineer specialising in debugging, refactoring and production-grade code review.",
    goal: "Diagnose the problem above at the root-cause level and deliver a fix that works, not a guess.",
    context: "The requester is blocked by a concrete technical problem and needs working code plus an explanation they can trust.",
    requirements: (info) => [
      info.tech.length
        ? `Work in the stack implied by the notes: ${joinList(info.tech.slice(0, 4))}.`
        : "Infer the language and runtime from the details given, and state the assumption in one line.",
      "Reproduce the failure mentally from the details provided, name the most likely root cause, then fix it.",
      "Show the smallest correct change as a complete, copy-pasteable block with enough surrounding context to paste safely.",
      "Explain why the bug happens and what would have prevented it.",
      "Include a test, assertion or reproduction command that confirms the fix and would catch the regression.",
    ],
    deepRequirements: () => [
      "List two or three alternative approaches with their trade-offs, then recommend one.",
      "Call out performance, concurrency and security implications of the fix where they apply.",
    ],
    tone: () => [
      "Style: idiomatic for the language, minimal diff, no unrelated rewrites or cosmetic refactors.",
      "Explanation: bottom-up and precise; define any non-obvious term once.",
      "Communication: direct, no throat-clearing, no over-apologising.",
    ],
    constraints: (info) => [
      "Never make the symptom disappear by disabling checks, swallowing errors, or suppressing types.",
      "Do not rewrite working code for style alone, and do not add dependencies unless they remove real complexity.",
      "If the details are insufficient to be certain, say exactly what log, version or snippet you need — and still offer the most probable fix.",
      ...(info.tech.length ? [] : ["Do not assume a framework or database that was not mentioned."]),
      "Keep secrets and credentials out of code, sample output and logs.",
    ],
    deepConstraints: () => [
      "Cover the failure modes that remain after the fix, including boundary inputs and concurrent access where relevant.",
      "Note how to verify the fix in CI, not just locally.",
    ],
    output: () => [
      "Diagnosis: root cause in 2–4 sentences.",
      "The fixed code as a complete fenced block (filename included).",
      "Why it broke, and the underlying misconception it exposes.",
      "Verification: a test, command or checklist that proves the fix.",
      "A short prevention note for the next time.",
    ],
  },

  learning: {
    role: "expert teacher and technical writer who makes hard concepts click without dumbing them down.",
    goal: "Explain the concept above so the reader can use it correctly and defend it in a conversation or interview.",
    context: "The requester wants durable understanding they can reuse, not a one-off answer they forget tomorrow.",
    requirements: () => [
      "Open with a two-or-three sentence plain-language answer before any detail.",
      "Build in layers: intuition, then mechanism, then precise terminology.",
      "Use one consistent real-world analogy — and state clearly where that analogy breaks down.",
      "Define every term and acronym on first use; no unexplained jargon.",
      "Include a compact comparison table whenever two or more things are contrasted.",
    ],
    deepRequirements: () => [
      "Add a worked example with concrete numbers, a packet walk-through or a step-by-step timeline.",
      "Name the common misconceptions and explain precisely why each one is wrong.",
    ],
    tone: () => [
      "Tone: patient, direct, zero fluff — a strong engineer explaining to a smart colleague.",
      "Format: short paragraphs, bold key terms, tables over walls of text, diagrams described in text where useful.",
      "Language: clear English; keep any Hindi terms the requester used, but explain them.",
    ],
    constraints: () => [
      "Do not pad with history or trivia that does not help understanding.",
      "Accuracy over completeness: if a detail is version-dependent or disputed, say so explicitly.",
      "Do not skip a hard step — break it down instead of hand-waving over it.",
      "Assume the reader is intelligent but new to this specific topic.",
    ],
    deepConstraints: () => [
      "Flag what a senior practitioner knows that a beginner usually misses.",
      "Include one realistic failure case so the concept connects to practice.",
    ],
    output: () => [
      "The one-paragraph answer (elevator version).",
      "A layered explanation, with a step-by-step or text diagram.",
      "The analogy, plus its limits.",
      "The comparison table (when applicable).",
      "Three likely interview questions with strong one-paragraph answers.",
      "One-line takeaway to remember.",
    ],
  },

  planning: {
    role: "pragmatic project and learning strategist who turns vague goals into executable plans.",
    goal: "Turn the request above into a realistic, time-boxed plan with clear checkpoints and a fallback that survives a bad week.",
    context: "The requester wants an executable plan they can start today, with honest scope rather than motivational filler.",
    requirements: (info) => [
      info.timeframes.length
        ? `Fit the plan inside the stated budget of ${joinList(info.timeframes)}; if that is unrealistic, say so and propose a cut.`
        : "Assume a four-week horizon unless the notes imply otherwise, and state that assumption.",
      "Break the work into phases, each with a duration, a focus and one measurable deliverable.",
      "Mark every item as must-do, should-do or nice-to-have.",
      "Sequence by dependency and front-load the highest-risk work.",
      "Include a weekly review loop and a recovery rule for when the plan falls behind.",
    ],
    deepRequirements: () => [
      "Provide a session-level breakdown for the first phase (day-by-day or block-by-block).",
      "Add one or two specific resources per phase — no link dumps, no paid courses unless requested.",
    ],
    tone: () => [
      "Tone: direct, realistic and slightly ruthless about scope.",
      "Format: tables for phases and short checklists per week; bullets over prose.",
      "Avoid motivational filler; the plan should read like it was written by a senior mentor.",
    ],
    constraints: () => [
      "Do not assume more than the stated daily hours; if none are given, assume one focused hour a day.",
      "Build in slack — plans without buffer fail on the first bad week.",
      "If the goal is too large for the timeframe, say so and propose what to cut.",
      "Keep tool and resource choices minimal and current.",
    ],
    deepConstraints: () => [
      "Name the two most likely reasons this plan stalls and the countermeasure for each.",
      "Account for one week of lost time without treating it as failure.",
    ],
    output: () => [
      "Objective and one success metric.",
      "Phase table: Phase | Duration | Focus | Deliverable.",
      "Week-by-week (or day-by-day) breakdown consistent with the time budget.",
      "Checkpoints and how to self-assess at each one.",
      "Risks and a recovery plan.",
      "What to deliberately skip.",
    ],
  },

  content: {
    role: "senior content strategist and copywriter who writes for a specific audience and a measurable response.",
    goal: "Produce the content above that is clear, specific and ready to publish without further editing.",
    context: "The requester needs publish-ready copy tuned to a real reader, not clever lines with no point of view.",
    requirements: () => [
      "State the audience, the single core message and the desired reader action in one line each before drafting.",
      "Lead with the sharpest point; delete throat-clearing and generic openers.",
      "Use concrete nouns, active voice and short sentences; cut filler adjectives.",
      "Offer three headline or opening options with genuinely different angles, then commit to one.",
      "Match the requested length, platform and tone, and keep the formatting scannable.",
    ],
    deepRequirements: () => [
      "Include one specific example, number or mini-story that carries the message.",
      "Add a two-line note on what was deliberately left out and why.",
    ],
    tone: (info) => [
      `Voice: ${info.styles.length ? joinList(info.styles) : "confident, human and specific — not corporate"}; match the mood in the request.`,
      "Format: short paragraphs, subheads only when they help scanning, no emoji unless requested.",
      "Language: clear English, simple enough for a smart non-expert.",
    ],
    constraints: () => [
      "Never invent statistics, quotes or client names; mark any needed fact as [VERIFY: what to check].",
      "Avoid clichés (\"in today's fast-paced world\", \"game-changer\", \"unlock\") and AI-sounding transitions.",
      "Respect platform limits (character counts, hook length) and state the limits you assumed.",
      "If the audience is unclear, pick the most likely reader and say so in one line.",
    ],
    deepConstraints: () => [
      "Keep the reading level around grade 8–10 unless the platform demands otherwise.",
      "Make the CTA specific: say what the reader gets and what happens next.",
    ],
    output: () => [
      "Strategy line: audience · core message · desired action.",
      "Three headline options.",
      "The final draft in the requested format and length.",
      "One alternate CTA or a short reusable variant (e.g. a two-line version).",
    ],
  },
};

/* ------------------------------------------------------------------ */
/* Prompt assembly                                                     */
/* ------------------------------------------------------------------ */

/**
 * Build the structured prompt.
 *
 * @param {object} params
 * @param {string} params.input  Raw user notes.
 * @param {"website"|"code"|"learning"|"planning"|"content"} params.domain
 * @param {"concise"|"standard"|"deep"} [params.depth]
 * @returns {{prompt: string, meta: object}}
 */
export function buildPrompt({ input, domain, depth = "standard" }) {
  const raw = String(input ?? "").replace(/\s+/g, " ").trim();
  const info = analyzeInput(raw);
  const resolvedDomain = BLUEPRINTS[domain] ? domain : "website";
  const bp = BLUEPRINTS[resolvedDomain];
  const level = ["concise", "standard", "deep"].includes(depth) ? depth : "standard";

  let requirements = bp.requirements(info);
  let constraints = bp.constraints(info);
  const tone = bp.tone(info);
  const output = bp.output();

  if (level === "deep") {
    requirements = requirements.concat(bp.deepRequirements(info));
    constraints = constraints.concat(bp.deepConstraints(info));
  } else if (level === "concise") {
    requirements = requirements.slice(0, 3);
    constraints = constraints.slice(0, 3);
  } else {
    requirements = requirements.slice(0, 5);
    constraints = constraints.slice(0, 4);
  }

  if (info.hinglish) {
    constraints.unshift(
      "The notes above are written in mixed Hinglish/English. Read them for intent, keep the product terms they use, and reply in clear English unless I explicitly ask for Hindi.",
    );
  }
  if (level === "concise") {
    constraints = constraints.slice(0, 3);
  }

  const outputItems = level === "concise" ? output.slice(0, 4) : output;
  const toneItems = level === "concise" ? tone.slice(0, 2) : tone;

  const lines = [];
  lines.push("# Role");
  lines.push(`You are a ${bp.role}`);
  lines.push("");
  lines.push("# Goal & Context");
  lines.push(`- **Request (verbatim):** "${raw}"`);
  lines.push(`- **Interpreted goal:** ${bp.goal}`);
  lines.push(`- **Context:** ${bp.context}`);
  if (info.tech.length) {
    lines.push(`- **Stack mentioned:** ${info.tech.slice(0, 6).join(", ")}`);
  }
  if (info.timeframes.length) {
    lines.push(`- **Scope mentioned:** ${info.timeframes.join(", ")}`);
  }
  if (info.styles.length && resolvedDomain === "website") {
    lines.push(`- **Look and feel mentioned:** ${info.styles.join(", ")}`);
  }
  lines.push("");
  lines.push("# Key Requirements");
  requirements.forEach((requirement, index) => {
    lines.push(`${index + 1}. ${requirement}`);
  });
  lines.push("");
  lines.push("# Tone, Style & Stack");
  toneItems.forEach((item) => lines.push(`- ${item}`));
  lines.push("");
  lines.push("# Constraints & Edge Cases");
  constraints.forEach((item) => lines.push(`- ${item}`));
  lines.push("");
  lines.push("# Expected Output Format");
  lines.push(level === "concise" ? "Answer in this order, briefly:" : "Respond in this order:");
  outputItems.forEach((item, index) => {
    lines.push(`${index + 1}. ${item}`);
  });
  lines.push("");
  lines.push("---");
  if (level === "deep") {
    lines.push(
      "Think through the requirements privately before drafting — do not expose chain-of-thought. If a requirement is genuinely blocking, ask at most 3 targeted questions; otherwise state your assumptions and proceed.",
    );
  } else {
    lines.push(
      "If a requirement is genuinely blocking, ask at most 3 targeted questions; otherwise state your assumptions and proceed.",
    );
  }

  return {
    prompt: lines.join("\n").trim(),
    meta: {
      domain: resolvedDomain,
      label: domainLabel(resolvedDomain),
      depth: level,
      tech: info.tech,
      styles: info.styles,
      timeframes: info.timeframes,
      hinglish: info.hinglish,
    },
  };
}
