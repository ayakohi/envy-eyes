// Blinding: strip every name that tells a grader which seat, model, company or persona made a run.
// It strips names, not voice; the grader prompt scores substance to cover the rest.

const BRANDS = [
  'Anthropic', 'Claude Code', 'Claude', 'Opus', 'Sonnet', 'Haiku', 'Fable', 'Cygnus',
  'Google', 'Gemini', 'Antigravity', 'DeepMind', 'Bard',
  'OpenAI', 'ChatGPT', 'GPT', 'Codex',
  'xAI', 'Grok',
];

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Names to strip for a set of seats: every brand, plus each seat's id, model and aliases.
// A seat's `aliases` carries any other name it answers to, eg. a persona name.
export function namesFor(seats) {
  const names = new Set(BRANDS);
  for (const s of seats) for (const v of [s.id, s.model, ...(s.aliases || [])]) if (v && v.length >= 3) names.add(v);
  // Longest first, so "Claude Code" goes before "Claude".
  return [...names].sort((a, b) => b.length - a.length);
}

export function redact(text, names) {
  let out = text;
  for (const n of names) out = out.replace(new RegExp(`(?<![A-Za-z0-9])${escape(n)}(?![A-Za-z0-9])`, 'gi'), '[redacted]');
  return out;
}

// Names still present in a text, for verification.
export function leaks(text, names) {
  return names.filter((n) => new RegExp(`(?<![A-Za-z0-9])${escape(n)}(?![A-Za-z0-9])`, 'i').test(text));
}
