// Markdown boundaries are recognized outside fenced examples only.
export class SkillDocument {
  constructor(body) { this.body = body; }

  headings() {
    const headings = [];
    let offset = 0;
    let fence;
    for (const line of this.body.split(/(?<=\n)/)) {
      const block = line.match(/^\s{0,3}(`{3,}|~{3,})([^\n]*)/);
      if (block) {
        if (!fence) fence = block[1];
        else if (block[1][0] === fence[0] && block[1].length >= fence.length && !block[2].trim()) fence = undefined;
      } else if (!fence) {
        const heading = line.match(/^(#{1,6})\s+(.+?)\s*\n?$/);
        if (heading) headings.push({ title: heading[2], level: heading[1].length, start: offset, bodyStart: offset + line.length });
      }
      offset += line.length;
    }
    return headings;
  }

  section(title) {
    const headings = this.headings();
    const matches = headings.filter(heading => heading.title === title);
    if (matches.length !== 1) throw new Error(`Expected one section '${title}', found ${matches.length}`);
    const heading = matches[0];
    const next = headings.find(item => item.start > heading.start && item.level <= heading.level);
    return { ...heading, end: next?.start ?? this.body.length };
  }

  extract(title, replacement) {
    const section = this.section(title);
    const content = this.body.slice(section.bodyStart, section.end).trim();
    this.body = this.body.slice(0, section.bodyStart) + `\n${replacement}\n\n` + this.body.slice(section.end);
    return content;
  }
}

export function parsePrompt(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) throw new Error('Prompt needs YAML frontmatter');
  const lines = match[1].split(/\r?\n/);
  const index = lines.findIndex(line => line.startsWith('description:'));
  if (index < 0) throw new Error('Prompt needs a description');
  let description = lines[index].slice('description:'.length).trim();
  if (/^[|>][-+]?$/.test(description)) {
    const continuation = [];
    for (const line of lines.slice(index + 1)) {
      if (line.trim() && !/^\s/.test(line)) break;
      if (line.trim()) continuation.push(line.trim());
    }
    description = continuation.join(' ');
  }
  if (description.startsWith('"')) description = JSON.parse(description);
  else if (description.startsWith("'")) description = description.slice(1, -1).replaceAll("''", "'");
  if (!description) throw new Error('Description cannot be empty');
  return { description, body: match[2] };
}
