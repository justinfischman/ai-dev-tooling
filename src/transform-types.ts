import type { Data } from './types.js';

/** A data-only expression language. Expressions cannot execute scripts or access I/O. */
export type TransformExpression =
  | { op: 'get'; path: string; required?: boolean }
  | { op: 'literal'; value: Data }
  | { op: 'object'; fields: Record<string, TransformExpression> }
  | { op: 'array' | 'concat'; items: TransformExpression[] }
  | { op: 'map'; from: TransformExpression; value: TransformExpression }
  | { op: 'filter'; from: TransformExpression; where: TransformExpression }
  | { op: 'lookup'; value: TransformExpression; cases: Record<string, Data>; fallback?: TransformExpression }
  | { op: 'replace'; value: TransformExpression; pattern: string; replacement: string; flags?: string }
  | { op: 'matches'; value: TransformExpression; pattern: string }
  | { op: 'if'; test: TransformExpression; then: TransformExpression; else?: TransformExpression }
  | { op: 'eq'; left: TransformExpression; right: TransformExpression }
  | { op: 'not' | 'string' | 'keys' | 'values' | 'omitEmpty' | 'resolve'; value: TransformExpression }
  | { op: 'default'; value: TransformExpression; fallback: TransformExpression }
  | { op: 'fail'; message: string }
  | { op: 'note'; message: string; value: TransformExpression };
