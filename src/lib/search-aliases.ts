/**
 * Bilingual Tamil / Tanglish / English search alias expansion for FissoFish.
 * Carefully scoped groups prevent cross-category false positives (e.g. "meen" never matches chicken).
 */

const ALIAS_GROUPS: string[][] = [
  // Core categories
  ["fish", "meen", "meenu", "மீன்", "seafood", "kadal meen"],
  ["chicken", "kozhi", "koli", "broiler", "கோழி", "சிக்கன்"],
  ["naatu kozhi", "nattu kozhi", "country chicken", "நாட்டுக்கோழி"],
  ["mutton", "goat", "aatu kari", "aattukari", "aadu", "ஆட்டுக்கறி", "மட்டன்"],
  ["egg", "eggs", "muttai", "mutta", "முட்டை"],
  ["pork", "pandri", "பன்றி"],
  ["duck", "vaathu", "vathu", "வாத்து"],
  ["quail", "kaadai", "kadai", "காடை"],
  ["turkey", "vaankozhi", "vankozhi", "வான்கோழி"],
  // Seafood varieties
  ["vanjaram", "vanjiram", "seer", "surmai", "neymeen", "king fish", "வஞ்சிரம்"],
  ["sankara", "shankara", "red snapper", "snapper", "சங்கரா"],
  ["mathi", "chaala", "sardine", "kavalai", "மத்தி"],
  ["ayala", "ayila", "bangda", "mackerel", "அயலை"],
  ["pomfret", "vaval", "vavval", "வவ்வால்"],
  ["prawn", "prawns", "shrimp", "eraal", "eral", "jhinga", "இறால்"],
  ["crab", "crabs", "nandu", "kekda", "நண்டு"],
  ["squid", "kanava", "kanavaai", "calamari", "கணவாய்"],
  ["nethili", "anchovy", "kozhuva", "நெத்திலி"],
  ["rohu", "roh", "kendai", "ரோகு"],
  ["catla", "theppu", "கட்லா"],
  ["murrel", "viral", "veral", "விரால்"],
  ["dry fish", "karuvadu", "karuvaadu", "கருவாடு"],
];

export function expandSearchTerms(query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const expanded = new Set<string>([q]);
  for (const group of ALIAS_GROUPS) {
    if (group.some((alias) => q === alias || (alias.length >= 4 && q.includes(alias)))) {
      for (const term of group) expanded.add(term);
    }
  }
  return Array.from(expanded);
}

export function matchesBilingualSearch(haystack: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = haystack.toLowerCase();
  const terms = expandSearchTerms(q);
  return terms.some((t) => hay.includes(t));
}
