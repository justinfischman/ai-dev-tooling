import type { DataMap } from '../types.js';
import type { Definition } from '../definitions/index.js';
import { agentTools, effectiveTools, type CapabilityCarrier, type Tool } from './capabilities.js';
import type { ToolCatalog } from './tool-catalog.js';

/** What a provider may read about the item being rendered. */
export interface BindingContext {
  definition: Definition;
  /** The tools already computed for the item (see `BindingProvider.effective`); providers fall back to the definition's own. */
  effective?: readonly Tool[];
  catalog: ToolCatalog;
}

/**
 * A named, generic source of a value a profile binds into its templates (`bindings: { TOOLS: { provider: effectiveTools } }`).
 * Providers are registered in src; a profile only selects one by name.
 */
export interface BindingProvider {
  readonly name: string;
  /** Item-level state the renderer computes once per item and passes back as `BindingContext.effective`; undefined when the provider has none. */
  effective(definition: Definition, items: readonly { id: string; definition: Definition }[], grantTarget: string): readonly Tool[] | undefined;
  /** The value bound under the profile's binding name; undefined binds nothing. */
  resolve(context: BindingContext): DataMap[] | undefined;
  /** Portability notes for the item (a tool the client cannot express). */
  notes(context: BindingContext): string[];
}

/** A definition viewed as a tool carrier: kinds without `capabilities` carry none. */
function carrierOf(definition: Definition): CapabilityCarrier {
  return { kind: definition.kind, name: definition.name, ...('capabilities' in definition ? { capabilities: definition.capabilities } : {}), ...(definition.dependencies ? { dependencies: definition.dependencies } : {}) };
}

/** An item's effective tools (own capabilities plus grants from its skills and rules), each resolved to this client's native names. The profile decides which kinds bind it. */
class EffectiveToolsProvider implements BindingProvider {
  public readonly name = 'effectiveTools';

  public effective(definition: Definition, items: readonly { id: string; definition: Definition }[], grantTarget: string): readonly Tool[] | undefined {
    return effectiveTools(carrierOf(definition), items, grantTarget);
  }

  private toolsOf({ definition, effective }: BindingContext): readonly Tool[] {
    return effective ?? agentTools(carrierOf(definition));
  }

  public resolve(context: BindingContext): DataMap[] | undefined {
    const tools = this.toolsOf(context);
    // Mirrors the original agent binding: only an item with capabilities or tools gets a value.
    if (!(carrierOf(context.definition).capabilities || tools.length)) return undefined;
    return tools.map(tool => context.catalog.resolve(tool.selector));
  }

  public notes(context: BindingContext): string[] {
    return this.toolsOf(context).flatMap(tool => context.catalog.unmappedNote(tool.selector) ?? []);
  }
}

/** The providers a profile may name. */
export class BindingProviders {
  private static readonly registered: ReadonlyMap<string, BindingProvider> = new Map<string, BindingProvider>([new EffectiveToolsProvider()].map(provider => [provider.name, provider]));

  public static names(): string[] { return [...BindingProviders.registered.keys()]; }
  public static has(name: string): boolean { return BindingProviders.registered.has(name); }
  public static get(name: string): BindingProvider {
    const provider = BindingProviders.registered.get(name);
    if (!provider) throw new Error(`Unknown binding provider: ${name} (registered: ${BindingProviders.names().join(', ')})`);
    return provider;
  }
}
