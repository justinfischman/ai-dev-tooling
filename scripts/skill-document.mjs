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
