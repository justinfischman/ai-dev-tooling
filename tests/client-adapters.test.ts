import type {ProjectableItem} from '../src/lib/client-adapters.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parse } from 'smol-toml';
import { unzipSync } from 'fflate';
import {parse as parseYaml} from 'yaml';
import { buildClientProjection, renderMcp, renderAgent, CLIENTS } from '../src/lib/client-adapters.js';

test('MCP adapters use native transports and environment syntax',()=>{
  assert.deepEqual(renderMcp('opencode','service',{command:'node',args:['${RUNNER}'],env:{KEY:'${SECRET}'}}),{type:'local',command:['node','{env:RUNNER}'],environment:{KEY:'{env:SECRET}'}});
  assert.deepEqual(renderMcp('codex','service',{url:'https://example.com',headers:{Authorization:'Bearer x'}}),{url:'https://example.com',http_headers:{Authorization:'Bearer x'}});
  assert.throws(()=>renderMcp('opencode','service',{command:'node',env:{KEY:'${SECRET:-fallback}'}}),/placeholder defaults/);
  assert.equal(renderMcp('claude-desktop','remote',{url:'https://example.com'}),null);
  assert.throws(()=>renderMcp('opencode','service',{url:'https://example.com',type:'sse'}),/SSE/);
  assert.throws(()=>renderMcp('codex','service',{url:'https://example.com',type:'sse'}),/SSE/);
});

test('native agent TOML survives quotes and preserves absolute resource links',async()=>{
  const home=await mkdtemp(path.join(os.tmpdir(),'adapter-agent-'));
  try {
    await mkdir(path.join(home,'agents'));
    await writeFile(path.join(home,'agents/helper.md'),'---\nname: helper\ndescription: Helpful agent\ntools: [shell, service.*]\n---\nUse "quotes" and [resource](resources/helper/file.md).\n');
    const agent: ProjectableItem={id:'agent:helper',kind:'agent',name:'helper',source:home,digest:'fixture',files:[],dependencies:[]};
    const rendered=parse(await renderAgent('codex',agent,home));
    assert.equal(rendered.name,'helper');
    assert.equal(typeof rendered.developer_instructions,'string');
    assert.match(rendered.developer_instructions as string,/Use "quotes"/);
    assert.ok((rendered.developer_instructions as string).includes(path.join(home,'agents/resources/helper/file.md')));
    assert.ok(!('tools' in rendered));
  } finally { await rm(home,{recursive:true,force:true}); }
});

test('custom home skills connect individually and desktop ZIP has one skill root',async()=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'adapter-skill-'));
  try {
    const home=path.join(root,'universal'),userHome=path.join(root,'user');
    await mkdir(path.join(home,'skills/demo'),{recursive:true});
    await writeFile(path.join(home,'skills/demo/SKILL.md'),'skill content');
    const selection: ProjectableItem[]=[{id:'skill:demo',kind:'skill',name:'demo',source:home,digest:'fixture',dependencies:[],files:[{relativePath:'skills/demo/SKILL.md',digest:'fixture'}]}];
    const catalog={items:new Map(selection.map(item=>[item.id,item]))};
    const native=await buildClientProjection({client:'codex',universalHome:home,userHome,selection,catalog});
    assert.deepEqual(native.links,[{path:path.join(userHome,'.agents/skills/demo'),target:path.join(home,'skills/demo')}]);
    const desktop=await buildClientProjection({client:'claude-desktop',universalHome:home,userHome,selection,catalog});
    assert.deepEqual(Object.keys(unzipSync(Buffer.from(desktop.files[0].content))),['demo/SKILL.md']);
    assert.equal(desktop.links.length,0);
    assert.match(desktop.manual[0],/Customize > Skills > \+ > \+ Create skill > Upload a skill/);
  } finally { await rm(root,{recursive:true,force:true}); }
});


test('installer MCP home resolves a custom path with spaces before client rendering',async()=>{
  const home='/tmp/custom tooling home';
  const config={command:'${AI_DEV_TOOLING_HOME}/bin/runner',args:['${AI_DEV_TOOLING_HOME}/skills/example/server.py','${RUNNER}'],env:{ROOT:'${AI_DEV_TOOLING_HOME}',SECRET:'${SECRET}'}};
  const original=JSON.stringify(config);
  const item: ProjectableItem={id:'mcp:example',kind:'mcp',name:'example',source:'fixture',digest:'fixture',files:[],dependencies:[],config};
  const projection=await buildClientProjection({client:'codex',universalHome:home,userHome:'/tmp/user',catalog:{items:new Map([[item.id,item]])},selection:[item]});
  assert.deepEqual(projection.configs[0].entries.example,{command:home+'/bin/runner',args:[home+'/skills/example/server.py','${RUNNER}'],env:{ROOT:home,SECRET:'${SECRET}'}});
  assert.equal(JSON.stringify(config),original);
});

for(const client of CLIENTS)test(`${client} resolves installer home without expanding ordinary environment placeholders`,async()=>{
  const home='/tmp/custom tooling home';
  const config={command:'uv',args:['run','--script','${AI_DEV_TOOLING_HOME}/skills/example/server.py','${RUNNER}'],env:{ROOT:'${AI_DEV_TOOLING_HOME}',SECRET:'${SECRET}'}};
  const original=JSON.stringify(config);
  const item: ProjectableItem={id:'mcp:example',kind:'mcp',name:'example',source:'fixture',digest:'fixture',files:[],dependencies:[],config};
  const projection=await buildClientProjection({client,universalHome:home,userHome:'/tmp/user',platform:'darwin',catalog:{items:new Map([[item.id,item]])},selection:[item]});
  const entry=projection.configs[0].entries.example;
  assert.deepEqual(entry,client==='opencode'?{type:'local',command:['uv','run','--script',home+'/skills/example/server.py','{env:RUNNER}'],environment:{ROOT:home,SECRET:'{env:SECRET}'}}:{command:'uv',args:['run','--script',home+'/skills/example/server.py','${RUNNER}'],env:{ROOT:home,SECRET:'${SECRET}'}});
  assert.equal(JSON.stringify(config),original);
  assert.ok(!JSON.stringify(entry).includes('${AI_DEV_TOOLING_HOME}'));
  if(['codex','chatgpt-desktop','claude-desktop'].includes(client)){
    assert.match(projection.warnings.join('\n'),/placeholders literally/);
    assert.match(projection.warnings.join('\n'),client==='claude-desktop'?/inherited environment/:/env_vars, env_http_headers, or bearer_token_env_var/);
    assert.ok(!projection.warnings.join('\n').includes('${SECRET}'));
    assert.equal((entry.env as Record<string,string>).SECRET,'${SECRET}');
  }else assert.equal(projection.warnings.length,0);
});

test('reserved home placeholder outside supported local fields fails before projection',async()=>{
  const item: ProjectableItem={id:'mcp:example',kind:'mcp',name:'example',source:'fixture',digest:'fixture',files:[],dependencies:[],config:{url:'https://example.com',headers:{ROOT:'${AI_DEV_TOOLING_HOME}'}}};
  await assert.rejects(buildClientProjection({client:'codex',universalHome:'/tmp/universal',userHome:'/tmp/user',catalog:{items:new Map([[item.id,item]])},selection:[item]}),/only supported/);
});

test('OpenCode agent frontmatter is V2 compatible and includes dynamic default deny/allow permissions',async()=>{
 const home=await mkdtemp(path.join(os.tmpdir(),'adapter-opencode-agent-'));
 try{
  await mkdir(path.join(home,'agents'));
  await writeFile(path.join(home,'agents/helper.md'),'---\nname: helper\ndescription: Helpful agent\ntools: [custom_tool]\nmcp: [github]\n---\nHelp the user.\n');
  const agent: ProjectableItem={id:'agent:helper',kind:'agent',name:'helper',source:home,digest:'fixture',files:[],dependencies:[]};
  const text=await renderAgent('opencode',agent,home),frontmatter=text.split('---')[1];
  assert.match(frontmatter,/mode: subagent/);
  const parsedMeta = parseYaml(frontmatter);
  assert.equal(parsedMeta.permissions['*'], 'deny');
  assert.equal(parsedMeta.permissions.read, 'allow');
  assert.equal(parsedMeta.permissions.glob, 'allow');
  assert.equal(parsedMeta.permissions.write, 'allow');
  assert.equal(parsedMeta.permissions.shell, 'allow');
  assert.equal(parsedMeta.permissions.custom_tool, 'allow');
  assert.equal(parsedMeta.permissions.github, 'allow');
  assert.equal(parsedMeta.permissions['github.*'], 'allow');
  assert.match(text,/Allowed capabilities requested by this role: custom_tool/);
 }finally{await rm(home,{recursive:true,force:true});}
});

test('all client derivatives preserve actionable tool, resource and permission contracts', async () => {
 const home = await mkdtemp(path.join(os.tmpdir(), 'adapter-equipment-'));
 try {
  await mkdir(path.join(home, 'agents'));
  const contract = '---\nname: helper\ndescription: Scoped helper\nskills: [inspect]\nrules: [scope]\n'+
   'tools: [discover_tools, read_resource, filesystem.read_text_file]\nagents: []\nmcp: [service]\n'+
   'tool_requirements:\n  required: [discover_tools, read_resource]\n  conditional:\n    - tools: [filesystem.read_text_file]\n      when: Source evidence is needed.\n      limits: Assigned repository only.\n'+
   'inputs: [Scoped question]\noutputs: [Verified evidence]\nresources: [Installed imported capsules]\n'+
   'permissions:\n  read: Assigned scope only.\n  write: None.\n  execute: None.\n  delegate: None.\n---\nRemain read-only.\n';
  await writeFile(path.join(home, 'agents/helper.md'), contract);
  const agent: ProjectableItem = {id:'agent:helper',kind:'agent',name:'helper',source:home,digest:'fixture',files:[],dependencies:[]};
  for (const client of CLIENTS) {
   const rendered = await renderAgent(client, agent, home);
   const instructions = ['codex','chatgpt-desktop'].includes(client) ? String(parse(rendered).developer_instructions) : rendered;
   for (const field of ['tool_requirements','inputs','outputs','resources','permissions']) assert.match(instructions, new RegExp(`${field}:`), `${client} lost ${field}`);
   assert.match(instructions, /Assigned repository only/);
   assert.match(instructions, /Installed imported capsules/);
   assert.match(instructions, /write: None/);
   assert.match(instructions, /MCP dependency service:/);
   assert.ok(instructions.includes(path.join(home, 'skills/inspect/SKILL.md')));
   assert.ok(instructions.includes(path.join(home, 'rules/scope/SKILL.md')));
   assert.match(instructions, /exact advertised identifiers, schemas, and execution wrappers/);
   assert.match(instructions, /same purpose, scope, and read\/write limits/);
   assert.match(instructions, /not client-enforced permissions/);
  }
  const projection = await buildClientProjection({client:'claude-desktop',universalHome:home,userHome:path.join(home,'user'),selection:[agent],catalog:{items:new Map([[agent.id,agent]])}});
  const exported = String(projection.files[0].content);
  const metadata = parseYaml(exported.split('---')[1]);
  assert.deepEqual(metadata.tools, ['discover_tools','read_resource','filesystem.read_text_file']);
  assert.deepEqual(metadata.agents, []);
  assert.deepEqual(metadata.skills, ['inspect']);
  assert.deepEqual(metadata.rules, ['scope']);
  assert.deepEqual(metadata.mcp, ['service']);
  assert.equal(metadata.permissions.write, 'None.');
  assert.match(exported, /scope.*SKILL.md/);
 } finally { await rm(home, {recursive:true,force:true}); }
});
