import type { Harness, Selection } from '../types.js';
import { ConfigItemView } from '../models/transform-model.js';
import { BindingProviders } from './binding-providers.js';

/** The size of one rendered field that is derived from a tool binding, for one item. */
export interface AllowlistSize {
  /** The item id. */
  id: string;
  /** The rendered field name. */
  field: string;
  /** How many tools the item declares or is granted. */
  declared: number;
  /** How many entries the field renders to in this profile. */
  rendered: number;
}

/** Per-item rendered sizes of every field that reads a tool binding, for items that carry tools; items without tools are skipped. */
export function allowlistSizes(selection: Selection, harness: Harness): AllowlistSize[] {
  const sizes: AllowlistSize[] = [];
  for (const entity of selection.items) {
    const kind = entity.definition.kind;
    const base = harness.model.entries.get(kind)?.base;
    for (const [binding, { provider }] of Object.entries(base?.bindings ?? {})) {
      const effective = BindingProviders.get(provider).effective(entity.definition, selection.items, harness.grantTarget);
      if (!effective?.length) continue;
      const entry = harness.model.entries.get(kind)!;
      const selected = entry.select(new ConfigItemView(harness.forItem(entity, { BODY: '' }, effective)));
      for (const output of selected.body.outputs ?? []) {
        for (const [field, template] of Object.entries(output.fields ?? {})) {
          if (!JSON.stringify(template).includes(`$${kind}.${binding}`)) continue;
          const value = harness.forItem(entity, { BODY: '' }, effective).deriveFields({ [field]: template }, {}, {})[field];
          sizes.push({ id: entity.id, field, declared: effective.length, rendered: Array.isArray(value) ? value.length : 0 });
        }
      }
    }
  }
  return sizes;
}

/** One message per item whose tool-bound field renders empty although the item declares tools. */
export function emptyAllowlistProblems(harnessName: string, sizes: readonly AllowlistSize[]): string[] {
  return sizes.filter(size => size.rendered === 0).map(size => `${harnessName}: ${size.id} declares ${size.declared} tool(s) but its rendered ${size.field} is empty`);
}
