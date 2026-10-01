import { layouts, ruleReferences } from './skill-layouts.mjs';
import { SkillDocument, parsePrompt } from './skill-document.mjs';

export class SkillCompiler {
  constructor({ name, category, text, marker, prompts }) {
    this.name = name;
    this.category = category;
    this.text = text;
    this.marker = marker;
    this.prompts = prompts;
    this.resources = new Map();
  }

  compile() {
    const slug = this.name.replace(/^(?:command|rule|agent|mcp)-/, '');
    const { description: originalDescription, body } = parsePrompt(this.text);
    const layout = this.category === 'command' ? layouts[slug] : undefined;
    if (this.category === 'command' && !layout) throw new Error(`Review a content layout for ${slug} before generating it`);
    const document = new SkillDocument(body);
    for (const placement of layout?.sections ?? []) {
      const prefix = placement.kind === 'template' ? 'templates' : 'references';
      const path = `${prefix}/${placement.file}`;
      const content = document.extract(placement.heading, `${placement.when} Read [${placement.file}](${path}).`);
      this.resources.set(path, `${this.marker}\n\n# ${placement.heading}\n\n${content}\n`);
    }
    // Reference-only commands describe standards; no reason to load their entire manuals at invocation.
    if (layout?.referenceOnly) {
      this.resources.set('references/standards.md', `${this.marker}\n\n${document.body.trim()}\n`);
      document.body = `# ${slug.replaceAll('-', ' ')}\n\n${layout.purpose}\n\nRead [the relevant standards](references/standards.md) when evaluating or changing this aspect of a project. Apply the rules to the requested scope; examples illustrate patterns and require adaptation.\n`;
    } else if (layout) {
      for (const [heading, file, purpose] of [
        ['Checklist', 'checklist.md', 'Check the completion criteria before reporting success.'],
        ['Output', 'result.md', 'Fill the result with observed changes and verification.'],
      ]) {
        if (!document.headings().some(item => item.title === heading)) continue;
        const path = `${heading === 'Output' ? 'templates' : 'references'}/${file}`;
        const content = document.extract(heading, `${purpose} Use [${file}](${path}).`);
        this.resources.set(path, `${this.marker}\n\n# ${heading}\n\n${content}\n`);
      }
      this.extractExamples(document);
    }
    if (this.category === 'agent') this.extractAgentSections(document);
    if (this.category === 'rule' && ruleReferences[slug]) {
      const referenceSlug = ruleReferences[slug];
      const source = this.prompts.get(referenceSlug);
      if (!source) throw new Error(`Missing rule reference ${referenceSlug}`);
      this.resources.set('references/standards.md', `${this.marker}\n\n${parsePrompt(source.text).body.trim()}\n`);
      document.body += '\nRead [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.\n';
    }
    const dependencies = this.dependencies(body);
    if (dependencies.size) {
      const links = [];
      for (const key of [...dependencies].sort()) {
        const source = this.prompts.get(key);
        const path = `references/${source.category}/${key}.md`;
        this.resources.set(path, `${this.marker}\n\n${source.text}\n`);
        links.push(`- [${key}](${source.category}/${key}.md): ${parsePrompt(source.text).description}`);
      }
      this.resources.set('references/dependencies.md', `${this.marker}\n\n# Supporting workflows and roles\n\nLoad only the definition needed for the active step. These are prompt definitions, not installed native agent APIs.\n\n${links.join('\n')}\n`);
      document.body += '\nWhen a step names a supporting workflow or role, find it in [the dependency index](references/dependencies.md) and read only that definition.\n';
    }
    if (layout?.scripts?.length) {
      const kind = slug === 'review-python-file' ? 'python' : 'react';
      document.body += slug === 'git-commit-detailed'
        ? '\nBefore committing, run `node scripts/check-staged-files.mjs --project /path/to/project` from this skill directory. This read-only check flags sensitive paths and staged symlinks; it is not a content secret scanner.\n'
        : `\nFor static analysis, run \`node scripts/run-static-checks.mjs --kind ${kind} --project /path/to/project --file path/inside/project\` from this skill directory. Required validators must already be installed; missing tools are failures, not successful checks. This runs no format fixes and complements the manual review.\n`;
    }
    const keywords = layout?.keywords ?? slug.split('-');
    const description = this.category === 'rule'
      ? `Apply ${slug.replaceAll('-', ' ')} constraints. ${body.split('\n').find(line => line.trim() && !line.startsWith('#'))?.trim() ?? originalDescription}`.slice(0, 1024)
      : originalDescription;
    const adaptation = ['command', 'agent'].includes(this.category)
      ? 'Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.\n'
      : 'Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.\n';
    return { entrypoint: `---\nname: ${this.name}\ndescription: ${JSON.stringify(description)}\nkeywords: ${JSON.stringify(keywords)}\n---\n\n${this.marker}\n\n${adaptation}\n${document.body.trim()}\n`,
      resources: this.resources, scripts: layout?.scripts ?? [], purpose: layout?.purpose ?? description, keywords };
  }

  extractAgentSections(document) {
    for (const heading of ['Output Format', 'Output', 'OUTPUT', 'Report Format', 'OUTPUT FORMAT']) {
      if (!document.headings().some(item => item.title === heading)) continue;
      const content = document.extract(heading, 'Use [the role output contract](templates/role-output.md) to report actual findings or completed work.');
      this.resources.set('templates/role-output.md', `${this.marker}\n\n# Role output contract\n\n${content}\n`);
      break;
    }
    for (const [heading, path] of [
      ['Detection Categories', 'references/detection-categories.md'],
      ['Phase 4: Generate the Advisor Agent', 'templates/project-advisor.md'],
      ['5c. Assemble the final plan', 'templates/implementation-plan.md'],
    ]) {
      if (!document.headings().some(item => item.title === heading)) continue;
      const content = document.extract(heading, `Consult [${heading}](${path}) when executing this part of the role.`);
      this.resources.set(path, `${this.marker}\n\n# ${heading}\n\n${content}\n`);
    }
    const frontmatter = this.text.match(/^---\r?\n([\s\S]*?)\r?\n---/)[1];
    if (/^(tools|model|context):/m.test(frontmatter)) {
      this.resources.set('references/client-capabilities.md', `${this.marker}\n\n# Original client metadata\n\nThese declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.\n\n\`\`\`yaml\n${frontmatter}\n\`\`\`\n`);
      document.body += '\nBefore executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.\n';
    }
  }

  dependencies(body) {
    const dependencies = new Set();
    const queue = ['command', 'agent'].includes(this.category) ? [body] : [];
    while (queue.length) {
      const text = queue.pop();
      for (const [key, source] of this.prompts) {
        if (source.text === this.text || `command-${key}` === this.name || dependencies.has(key)) continue;
        if (new RegExp(`(?<![a-z0-9-])${key.replaceAll('.', '\\.')}(?![a-z0-9-])`).test(text)) {
          dependencies.add(key);
          queue.push(source.text);
        }
      }
    }
    return dependencies;
  }

  extractExamples(document) {
    // Only fenced, language-labelled implementation examples move here. Shell snippets
    // contain placeholders and remain instructions; they are never blindly made executable.
    const examples = [];
    document.body = document.body.replace(/^```(python|typescript|tsx|yaml|toml|json)\s*\n([\s\S]*?)^```\s*$/gm, (block, language, code) => {
      const heading = `Example ${examples.length + 1}`;
      examples.push(`## ${heading}\n\n\`\`\`${language}\n${code}\`\`\`\n`);
      return `Read [${heading.toLowerCase()}](references/examples.md#${heading.toLowerCase().replace(' ', '-')}) for this pattern.\n`;
    });
    if (examples.length) this.resources.set('references/examples.md', `${this.marker}\n\n# Illustrative patterns\n\nThese examples are documentation, not standalone scripts or complete application implementations.\n\n${examples.join('\n')}\n`);
  }
}
