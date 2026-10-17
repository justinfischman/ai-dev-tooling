import { type Collection, type ItemId, type Selection } from '../types.js';
import { itemId } from './validation.js';

export function expandSelectors(selectors: readonly string[], candidates: Iterable<ItemId>, all = false): ItemId[] {
  if (all && selectors.length) throw new Error('Use selections or --all, not both');
  const catalog = [...candidates].sort();
  const roots = new Set<ItemId>(all ? catalog : []);
  for (const selector of selectors) {
    if (/[?*]/.test(selector)) {
      if (!/^(agent|skill|rule|command|plugin|mcp):[a-z0-9*?-]+$/.test(selector)) throw new Error(`Invalid selector: ${selector}`);
      const pattern = new RegExp(`^${selector.replace(/\*/g, '.*').replace(/\?/g, '.')}$`);
      const matches = catalog.filter(id => pattern.test(id));
      if (!matches.length) throw new Error(`No objects match: ${selector}`);
      matches.forEach(id => roots.add(id));
    } else roots.add(itemId(selector));
  }
  if (!roots.size) throw new Error('Select kind:name objects or --all');
  return [...roots].sort();
}

export function select(collection: Collection, selectors: readonly string[], all = false): Selection {
  const roots = expandSelectors(selectors, collection.items.keys(), all);
  const visited = new Set<ItemId>();
  const items: Selection['items'] = [];
  function visit(id: ItemId, chain: ItemId[]): void {
    const tool = collection.items.get(id);
    if (!tool) throw new Error(`Unknown object: ${[...chain, id].join(' -> ')}`);
    // Mutual actor references are valid. Closure traversal terminates on cycles.
    if (visited.has(id)) return;
    visited.add(id);
    for (const dependency of tool.dependencies) visit(dependency, [...chain, id]);
    items.push(tool);
  }
  roots.forEach(id => visit(id, []));
  return { roots, items };
}
