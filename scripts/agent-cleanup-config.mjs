import path from 'node:path';

export const configPaths = [
  '.claude/settings.json', '.claude/CLAUDE.md', '.claude.json',
  '.codex/config.toml', '.codex/hooks.json', '.codex/AGENTS.md',
  '.cursor/mcp.json', '.cursor/hooks.json', '.gemini/settings.json', '.gemini/GEMINI.md',
  '.config/opencode/opencode.json', '.config/opencode/opencode.jsonc',
];

const ownedHooks = new Set([
  'cbm-code-discovery-gate', 'cbm-session-reminder', 'cbm-subagent-reminder',
  'audit-logger.sh', 'edit-compliance-check.sh', 'final-audit.sh', 'format-on-edit.sh',
  'git-guard.sh', 'rule-compliance-check.sh', 'sensitive-file-guard.sh', 'session-context.sh',
]);

function knownHook(command, home, removableHookPaths) {
  if (typeof command !== 'string') return false;
  const unquoted = command.replace(/^(['"])(.*)\1$/, '$2');
  return ['.claude', '.codex', '.cursor'].some(agent => {
    const prefixes = [`${home}/${agent}/hooks/`, `$HOME/${agent}/hooks/`, `~/${agent}/hooks/`];
    return prefixes.some(prefix => unquoted.startsWith(prefix) && ownedHooks.has(unquoted.slice(prefix.length)) && (!removableHookPaths || removableHookPaths.has(`${agent}/hooks/${unquoted.slice(prefix.length)}`)));
  });
}

function ownedServer(name, server) {
  if (!server || typeof server !== 'object' || Array.isArray(server)) return false;
  const { command, args } = server;
  return ['codebase-memory', 'codebase-memory-mcp'].includes(name) && (
    (typeof command === 'string' && path.basename(command) === 'codebase-memory-mcp' && (!args || (Array.isArray(args) && args.length === 0))) ||
    (command === 'npx' && Array.isArray(args) && JSON.stringify(args) === '["-y","codebase-memory-mcp"]')
  );
}

function transformJson(content, home, reasons, removableHookPaths) {
  const data = JSON.parse(content);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Expected configuration object');
  const clean = object => {
    if (!object || typeof object !== 'object' || Array.isArray(object)) return;
    if (object.hooks && typeof object.hooks === 'object') {
      for (const [event, entries] of Object.entries(object.hooks)) {
        if (!Array.isArray(entries)) continue;
        object.hooks[event] = entries.flatMap(entry => {
          if (!entry || !Array.isArray(entry.hooks)) return [entry];
          const hooks = entry.hooks.filter(hook => !knownHook(hook.command, home, removableHookPaths));
          if (hooks.length !== entry.hooks.length) reasons.push(`Remove repository hook registration (${event})`);
          return hooks.length ? [{ ...entry, hooks }] : [];
        });
        if (!object.hooks[event].length) delete object.hooks[event];
      }
      if (!Object.keys(object.hooks).length) delete object.hooks;
    }
    for (const key of ['mcpServers', 'mcp_servers']) {
      if (!object[key] || typeof object[key] !== 'object') continue;
      for (const [name, server] of Object.entries(object[key])) {
        if (ownedServer(name, server)) { delete object[key][name]; reasons.push(`Remove repository MCP registration (${name})`); }
      }
    }
  };
  clean(data);
  if (data.projects && typeof data.projects === 'object') for (const project of Object.values(data.projects)) clean(project);
  return reasons.length ? `${JSON.stringify(data, null, 2)}\n` : content;
}

function transformToml(content, home, reasons, warnings) {
  if (/^\s*[^#\n]*'''|^\s*[^#\n]*"""/m.test(content)) {
    warnings.push('TOML multiline strings require manual review; configuration preserved'); return content;
  }
  const blocks = content.split(/(?=^\s*\[)/m);
  const result = blocks.filter(block => {
    const header = block.match(/^\s*(\[.*?\])\s*$/m)?.[1];
    if (!header) return true;
    const server = header.match(/^\[mcp_servers\.(codebase-memory(?:-mcp)?)\]$/);
    if (server) {
      const command = block.match(/^command\s*=\s*"([^"]*)"\s*$/m)?.[1];
      const rawArgs = block.match(/^args\s*=\s*(\[[^\n]*\])\s*$/m)?.[1];
      let args;
      try { args = rawArgs ? JSON.parse(rawArgs) : undefined; } catch { return true; }
      if (ownedServer(server[1], { command, args })) { reasons.push(`Remove repository MCP registration (${server[1]})`); return false; }
    }
    if (/^\[\[hooks\.(SessionStart|SubagentStart)(?:\.hooks)?\]\]$/.test(header)) {
      if (/codebase-memory-mcp['"]?\s+hook-augment/.test(block)) {
        const commands = [...block.matchAll(/^command(?:_windows)?\s*=\s*"([^\n]*)"\s*$/gm)].map(match => match[1]);
        if (commands.length && commands.every(command => command.includes(`${home}/.local/bin/codebase-memory-mcp`) && /hook-augment$/.test(command))) {
          reasons.push('Remove codebase-memory hook augmentation'); return false;
        }
      }
      // Keep empty parent array tables until the corresponding child is positively identified.
    }
    return true;
  });
  if (reasons.length && /\[hooks\.state\./.test(content)) warnings.push('Hook state bookkeeping preserved; client may retain inactive status entries');
  return result.join('').replace(/^\[\[hooks\.(SessionStart|SubagentStart)\]\]\s*(?=^\[|$(?![\s\S]))/gm, '');
}

export function transformConfig(relativePath, content, options = {}) {
  const { home = process.env.HOME, globalRuleTexts = [], removableHookPaths } = options;
  const reasons = [];
  const warnings = [];
  let output = content;
  if (relativePath.endsWith('.md')) {
    output = output.replace(/<!-- codebase-memory-mcp:start -->[\s\S]*?<!-- codebase-memory-mcp:end -->\r?\n?/g, () => {
      reasons.push('Remove marked codebase-memory instructions'); return '';
    });
    for (const rules of globalRuleTexts) {
      const exact = rules.trim();
      if (exact && output.includes(exact)) { output = output.replace(exact, ''); reasons.push('Remove exact repository global rules'); }
    }
    if (reasons.includes('Remove exact repository global rules')) {
      output = output.replace(/# Ported Claude Global Rules\r?\n\r?\nThe following rules were migrated from `[^`]+` so Codex sessions preserve the same working style, quality gates, and memory\/codebase expectations\.\r?\n?/, '');
    }
    if (output.includes('# Global Rules')) warnings.push('Unmatched global rules preserved for manual review');
    if (reasons.length) output = output.trim() ? `${output.trim()}\n` : '';
  } else if (relativePath.endsWith('.toml')) output = transformToml(content, home, reasons, warnings);
  else if (relativePath.endsWith('.jsonc')) warnings.push('JSONC configuration preserved; review repository MCP registrations manually');
  else {
    try { output = transformJson(content, home, reasons, removableHookPaths); }
    catch { warnings.push('Configuration could not be parsed safely; preserved for manual review'); }
  }
  return { content: output, reasons, warnings };
}
