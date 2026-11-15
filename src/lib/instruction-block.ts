import { digest } from './validation.js';

export const BLOCK_BEGIN = '<!-- ai-dev-tooling:begin -->';
export const BLOCK_END = '<!-- ai-dev-tooling:end -->';
const SECTION_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
/** One short line starts each rule section; the rule name is the `## name` heading that follows it. */
const SECTION_DELIMITER = '<!--adt-->\n';
const DELIMITER_PREFIX = '<!--adt';

/** One rule rendered for an aggregated instruction file. */
/** `source` is the digest of the canonical definition the text was rendered from; it ignores harness-specific rewriting. */
export interface RuleSection { name: string; text: string; source?: string }
/** The digest of a section's text as it stands on disk when the owning state last wrote or joined it. */
export interface BlockSection { name: string; digest: string }
/** `content` is set only for a schema 3 state that recorded the whole block; the next write replaces it with `sections`. */
export interface BlockOwnership { kind: 'block'; path: string; sections: BlockSection[]; content?: string }

export const isSectionName = (value: unknown): value is string => typeof value === 'string' && SECTION_NAME.test(value);

export function locateBlock(text: string): { start: number; finish: number; content: string } | null {
  const start = text.indexOf(BLOCK_BEGIN);
  const closing = text.indexOf(BLOCK_END);
  if (start === -1 && closing === -1) return null;
  if (start === -1 || closing < start || text.indexOf(BLOCK_BEGIN, start + BLOCK_BEGIN.length) !== -1 || text.indexOf(BLOCK_END, closing + BLOCK_END.length) !== -1) throw new Error('Malformed managed instruction block');
  return { start, finish: closing + BLOCK_END.length, content: text.slice(start + BLOCK_BEGIN.length, closing) };
}

const headingName = (text: string): string | null => {
  const match = /^## ([^\n]+)\n/.exec(text);
  return match && isSectionName(match[1]) ? match[1] : null;
};

/** Sections by rule name, or null when the content is not exactly a sequence of delimited sections. */
export function parseSections(content: string): Map<string, string> | null {
  const sections = new Map<string, string>();
  if (content === '') return sections;
  if (!content.startsWith('\n')) return null;
  const parts = content.slice(1).split(SECTION_DELIMITER);
  if (parts[0] !== '') return null;
  for (const text of parts.slice(1)) {
    const name = headingName(text);
    if (name === null || sections.has(name)) return null;
    sections.set(name, text);
  }
  return sections.size ? sections : null;
}

/** Another state that lists sections of the same block; `rendered` re-renders its rules for the shared-section refresh. */
export interface BlockContributor { harness: string; ownership: BlockOwnership; sources: ReadonlyMap<string, string>; rendered: () => Promise<readonly RuleSection[]> }
export type ComposedBlock =
  | { conflict: string; detail: string }
  | { content: string | null; sections: BlockSection[]; rebased: Map<string, BlockSection[]>; notes: string[] };

/**
 * Compose the managed block from the rule sections every state contributes, ordered by rule name.
 * A rule listed by several states has one primary contributor: the first harness by sorted name. The primary's
 * rendering is the section text, so install order never changes the output. An update by the primary (or a
 * removal that leaves it listing the rule) rewrites the section and rebases the other contributors' digests
 * (`rebased`); a non-primary update keeps the text on disk and adds a note naming the primary.
 */
export async function composeBlock(input: { harness: string; text: string; mine?: BlockOwnership; others: readonly BlockContributor[]; desired: readonly RuleSection[] }): Promise<ComposedBlock> {
  const { mine, others, desired } = input;
  const conflict = (detail: string): ComposedBlock => ({ conflict: 'Modified or unmanaged instruction block', detail });
  const fix = 'restore the section text or delete the section from the block, then retry';
  const current = locateBlock(input.text);
  const owners = mine ? [mine, ...others.map(other => other.ownership)] : others.map(other => other.ownership);
  let disk = new Map<string, string>();
  if (mine?.content !== undefined) {
    if (current?.content !== mine.content) return conflict(`the block no longer matches what ${input.harness} wrote; ${fix}`);
  } else {
    if (current && !owners.length) return conflict('no installed harness owns this block; remove it or move your text outside the markers');
    if (current) {
      const parsed = parseSections(current.content);
      if (!parsed) return conflict(`the block holds text that is not a rule section (each section starts with a ${SECTION_DELIMITER.trim()} line); ${fix}`);
      disk = parsed;
    }
    const recorded = new Map<string, Set<string>>();
    for (const owner of owners) for (const section of owner.sections) recorded.set(section.name, (recorded.get(section.name) ?? new Set()).add(section.digest));
    if (!current && recorded.size) return conflict(`the ${BLOCK_BEGIN} and ${BLOCK_END} markers were not found; the file was likely rewritten by another tool; restore the markers around the installed sections, then retry`);
    const listedBy = (name: string): string => [...(mine?.sections.some(section => section.name === name) ? [input.harness] : []), ...others.filter(other => other.ownership.sections.some(section => section.name === name)).map(other => other.harness)].sort().join(', ');
    const edited = [...disk].filter(([name, text]) => !recorded.get(name)?.has(digest(text))).map(([name]) => name);
    const missing = [...recorded.keys()].filter(name => !disk.has(name));
    if (edited.length || missing.length) {
      const parts = [...edited.map(name => `section ${name} was edited (listed by ${listedBy(name) || 'no harness'})`), ...missing.map(name => `section ${name} is missing (listed by ${listedBy(name)})`)];
      return conflict(`${parts.join('; ')}; ${fix}`);
    }
  }
  const holders = (name: string): BlockContributor[] => others.filter(other => other.ownership.sections.some(section => section.name === name));
  const fresher = new Map<string, Map<string, string>>();
  const rebase = (name: string, text: string): void => {
    for (const holder of holders(name)) fresher.set(holder.harness, (fresher.get(holder.harness) ?? new Map()).set(name, digest(text)));
  };
  const notes: string[] = [];
  const final = new Map<string, string>();
  for (const rule of desired) {
    if (!isSectionName(rule.name) || headingName(rule.text) !== rule.name) throw new Error(`Rule ${rule.name} cannot be rendered as an instruction block section`);
    if (rule.text.includes(DELIMITER_PREFIX)) throw new Error(`Rule ${rule.name} contains installer block delimiters`);
    const text = rule.text.endsWith('\n') ? rule.text : `${rule.text}\n`;
    const sharing = holders(rule.name);
    const existing = disk.get(rule.name);
    if (!sharing.length || existing === undefined) { final.set(rule.name, text); continue; }
    const primary = [input.harness, ...sharing.map(other => other.harness)].sort()[0];
    if (primary === input.harness) {
      final.set(rule.name, text);
      if (text !== existing) rebase(rule.name, text);
    } else {
      final.set(rule.name, existing);
      if (text !== existing && rule.source !== undefined && sharing.find(other => other.harness === primary)?.sources.get(rule.name) !== rule.source) notes.push(`rule ${rule.name} is shared; update --harness ${primary} to refresh it`);
    }
  }
  const own = [...final.keys()].sort().map(name => ({ name, digest: digest(final.get(name)!) }));
  const renderings = new Map<string, readonly RuleSection[]>();
  for (const name of new Set(others.flatMap(other => other.ownership.sections.map(section => section.name)))) {
    if (final.has(name)) continue;
    const primary = holders(name).sort((a, b) => a.harness.localeCompare(b.harness))[0];
    let text = disk.get(name)!;
    if (!renderings.has(primary.harness)) renderings.set(primary.harness, await primary.rendered());
    const fresh = renderings.get(primary.harness)!.find(rule => rule.name === name)?.text;
    if (fresh !== undefined && !fresh.includes(DELIMITER_PREFIX) && fresh !== text) { text = fresh; rebase(name, text); }
    final.set(name, text);
  }
  const rebased = new Map<string, BlockSection[]>();
  for (const other of others) {
    const updates = fresher.get(other.harness);
    if (updates) rebased.set(other.harness, other.ownership.sections.map(section => updates.has(section.name) ? { name: section.name, digest: updates.get(section.name)! } : section));
  }
  const names = [...final.keys()].sort();
  return { content: names.length ? `\n${names.map(name => `${SECTION_DELIMITER}${final.get(name)!}`).join('')}` : null, sections: own, rebased, notes };
}

/** Why the block on disk differs from what this state recorded, or null when every recorded section is intact. */
export function blockDriftReason(owner: BlockOwnership, text: string): string | null {
  const current = locateBlock(text);
  if (!current) return `the ${BLOCK_BEGIN} and ${BLOCK_END} markers were not found; the file was likely rewritten by another tool`;
  if (owner.content !== undefined) return current.content === owner.content ? null : 'the block content was changed';
  const disk = parseSections(current.content);
  if (!disk) return 'the block holds text that is not a rule section';
  const changed = owner.sections
    .filter(section => digest(disk.get(section.name) ?? '\0missing') !== section.digest)
    .map(section => `section ${section.name} ${disk.has(section.name) ? 'was edited' : 'is missing'}`);
  return changed.length ? changed.join('; ') : null;
}
