import type { DefinitionBase } from './base.js';

/** Canonical, client-neutral event names. Which of them are accepted today is decided by the event catalog, not by this type. */
export type HookEventName = 'tool.before' | 'tool.after' | 'prompt.submit' | 'session.start' | 'session.end' | 'turn.end'
  | 'permission.request' | 'subagent.start' | 'subagent.stop' | 'compact.before' | 'compact.after';
export type HookOutcome = 'success' | 'failure' | 'any';
/** `outcome` is only meaningful on `tool.after`; the validator rejects it elsewhere. */
export interface HookEvent { name: HookEventName; outcome?: HookOutcome }
export type HookSelector = { kind: 'all' } | { kind: 'tools'; tools: string[] };
export type HookEffect = 'observe' | 'deny' | 'rewrite-input' | 'rewrite-output' | 'add-context' | 'continue-turn' | 'allow';
export interface CommandHandler {
  type: 'command';
  command: string;
  args: string[];
  cwd: 'project' | 'package';
  timeoutSeconds: number;
  onError: 'allow' | 'deny';
}
/** Discriminated on `type`; `command` is the only variant in v1. */
export type HandlerSpec = CommandHandler;
export interface HookDefinition extends DefinitionBase<'hook'> {
  events: HookEvent[];
  selector: HookSelector;
  effects: HookEffect[];
  handler: HandlerSpec;
  onUnsupported: 'fail' | 'skip';
}
