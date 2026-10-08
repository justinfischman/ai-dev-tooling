#!/usr/bin/env node
import { catalog, installMcp, adapters } from '../scripts/mcp-install.mjs';

const help = `AI developer tooling (Node 20+)
  ai-dev-tooling mcp list
  ai-dev-tooling mcp add NAME [NAME...] --agent AGENT [--agent AGENT...]
  ai-dev-tooling mcp remove NAME [NAME...] --agent AGENT
Options: --global, --project PATH, --dry-run, --force
Use --agent all for all supported MCP clients: ${Object.keys(adapters).join(', ')}.
Skills: npx skills add . --list; npx skills add . --skill NAME --global
This installed capsule is self-contained; MCP configuration never starts a server.`;

try {
  const [category, action, ...args] = process.argv.slice(2);
  if (!category || category === '--help') console.log(help);
  else if (category !== 'mcp' || !['list', 'add', 'remove'].includes(action)) throw new Error(help);
  else if (action === 'list') {
    if (args.length) throw new Error('mcp list takes no options');
    for (const [name, server] of Object.entries(await catalog())) console.log(`${name}: ${server.description}`);
  } else {
    const options = { names: [], agents: [] };
    for (let index = 0; index < args.length; index++) {
      const arg = args[index];
      if (['--agent', '--project'].includes(arg)) {
        const value = args[++index];
        if (!value || value.startsWith('--')) throw new Error(`Missing value for ${arg}`);
        if (arg === '--agent') options.agents.push(...(value === 'all' ? Object.keys(adapters) : [value]));
        else options.project = value;
      } else if (arg === '--global') options.global = true;
      else if (arg === '--dry-run') options.dryRun = true;
      else if (arg === '--force') options.force = true;
      else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
      else options.names.push(arg);
    }
    if (options.global && options.project) throw new Error('Choose --global or --project, not both');
    const plans = await installMcp({ ...options, remove: action === 'remove' });
    for (const plan of plans) console.log(`${plan.dryRun ? 'Preview' : 'Applied'}: ${plan.path} (${plan.changed ? action : 'unchanged'})`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
