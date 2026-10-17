/** Rewrite inline and reference-style Markdown destinations, leaving fenced examples alone. */
export function mapMarkdownLinks(text: string, rewrite: (reference: string) => string): string {
  const parts = text.split(/(^[ \t]*```[^\n]*\n[\s\S]*?^[ \t]*```[ \t]*$|^[ \t]*~~~[^\n]*\n[\s\S]*?^[ \t]*~~~[ \t]*$)/gm);
  return parts.map((part, index) => {
    if (index % 2) return part;
    return part.replace(/(\[[^\]]*\]\()(<[^>]+>|[^\s)]+)([^)]*\))/g,
      (_match, prefix: string, reference: string, suffix: string) => `${prefix}<${rewrite(reference.replace(/^<|>$/g, ''))}>${suffix}`,
    ).replace(/^(\s*\[[^\]]+\]:\s*)(<[^>]+>|\S+)(.*)$/gm,
      (_match, prefix: string, reference: string, suffix: string) => `${prefix}<${rewrite(reference.replace(/^<|>$/g, ''))}>${suffix}`,
    );
  }).join('');
}
