import type { Data } from '../types.js';

export type JsonType = 'null' | 'boolean' | 'object' | 'array' | 'number' | 'integer' | 'string';
export type JsonSchema = boolean | JsonSchemaObject;

/** Recursive JSON Schema contracts, including the nested result records used by bundled workflows. */
export interface JsonSchemaObject {
  $schema?: string; $id?: string; $ref?: string; $anchor?: string;
  $dynamicRef?: string; $dynamicAnchor?: string; $comment?: string;
  title?: string; description?: string; type?: JsonType | JsonType[];
  properties?: Record<string, JsonSchema>; patternProperties?: Record<string, JsonSchema>;
  $defs?: Record<string, JsonSchema>; definitions?: Record<string, JsonSchema>;
  required?: string[]; additionalProperties?: JsonSchema; unevaluatedProperties?: JsonSchema;
  propertyNames?: JsonSchema; dependentRequired?: Record<string, string[]>;
  dependentSchemas?: Record<string, JsonSchema>; dependencies?: Record<string, JsonSchema | string[]>;
  items?: JsonSchema; prefixItems?: JsonSchema[]; additionalItems?: JsonSchema;
  contains?: JsonSchema; unevaluatedItems?: JsonSchema;
  allOf?: JsonSchema[]; anyOf?: JsonSchema[]; oneOf?: JsonSchema[]; not?: JsonSchema;
  if?: JsonSchema; then?: JsonSchema; else?: JsonSchema;
  enum?: Data[]; const?: Data; default?: Data; examples?: Data[];
  minimum?: number; maximum?: number; exclusiveMinimum?: number; exclusiveMaximum?: number; multipleOf?: number;
  minLength?: number; maxLength?: number; pattern?: string; format?: string;
  minItems?: number; maxItems?: number; uniqueItems?: boolean; minContains?: number; maxContains?: number;
  minProperties?: number; maxProperties?: number;
  readOnly?: boolean; writeOnly?: boolean; deprecated?: boolean;
  contentEncoding?: string; contentMediaType?: string; contentSchema?: JsonSchema;
  [extension: `x-${string}`]: Data | undefined;
}
