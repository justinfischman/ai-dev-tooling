import { KINDS, type Collection, type EntityId, type Selection } from '../types.js';
import { entityId } from './validation.js';

export function expandSelectors(selectors: readonly string[], candidates: Iterable<EntityId>, all = false): EntityId[] {
  if (all && selectors.length) throw new Error('Use selections or --all, not both');
  const catalog = [...candidates].sort();
  const roots = new Set<EntityId>(all ? catalog : []);
  for (const selector of selectors) {
    if (/[?*]/.test(selector)) {
      if (!new RegExp(`^(${KINDS.join('|')}):[a-z0-9*?-]+$`).test(selector)) throw new Error(`Invalid selector: ${selector}`);
      const pattern = new RegExp(`^${selector.replace(/\*/g, '.*').replace(/\?/g, '.')}$`);
      const matches = catalog.filter(id => pattern.test(id));
      if (!matches.length) throw new Error(`No objects match: ${selector}`);
      matches.forEach(id => roots.add(id));
    } else roots.add(entityId(selector));
  }
  if (!roots.size) throw new Error('Select kind:name objects or --all');
  return [...roots].sort();
}

export function select(collection: Collection, selectors: readonly string[], all = false): Selection {
  const roots = expandSelectors(selectors, collection.items.keys(), all);
  const visited = new Set<EntityId>();
  const items: Selection['items'] = [];
  function visit(id: EntityId, chain: EntityId[]): void {
    const entity = collection.items.get(id);
    if (!entity) throw new Error(`Unknown object: ${[...chain, id].join(' -> ')}`);
    // Mutual actor references are valid. Closure traversal terminates on cycles.
    if (visited.has(id)) return;
    visited.add(id);
    for (const dependency of entity.dependencies) visit(dependency, [...chain, id]);
    items.push(entity);
  }
  roots.forEach(id => visit(id, []));
  return { roots, items };
}
