import { main } from '../../src/cli.js';
import { fakeProfiles } from '../helpers.js';

const profiles = fakeProfiles({
  alpha: {},
  beta: { canonicalPath: '.alternate/definitions/{kind}/{name}.yaml', plugin: { resourcePath: '.alternate/bundles/{name}' }, mcp: { path: '.alternate/mcp.json', resourcePath: '.alternate/mcp-resources/{name}' }, transforms: {
    skill: { path: '.alternate/skills/{name}/SKILL.md', resourcePath: '.alternate/skills/{name}' },
    command: { path: '.alternate/commands/{name}.md', resourcePath: '.alternate/command-resources/{name}' },
    agent: { path: '.alternate/agents/{name}.md', resourcePath: '.alternate/agent-resources/{name}' },
    rule: { path: '.alternate/rules/{name}.md', resourcePath: '.alternate/rule-resources/{name}' },
  } },
  gamma: {},
});
main(process.argv.slice(2), profiles).catch((error: unknown) => {
  console.error(`ai-dev-tooling: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
