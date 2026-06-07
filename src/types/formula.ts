/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DataType = 'number' | 'string' | 'date' | 'boolean';

export interface ColumnDefinition {
  id: string;
  name: string;      // e.g. "Sales"
  type: DataType;    // e.g. "number"
}

export type RowData = Record<string, string | number | boolean | null>;

export interface DataSnippet {
  id: string;
  name: string;
  columns: ColumnDefinition[];
  rows: RowData[];
  description: string;
  defaultFormula: string;
  defaultCalculationType: 'column' | 'measure';
  defaultGroupByColumn?: string;
}

export interface Token {
  type: 'NUMBER' | 'STRING' | 'IDENTIFIER' | 'COLUMN' | 'OPERATOR' | 'PAREN_OPEN' | 'PAREN_CLOSE' | 'COMMA' | 'EOF';
  value: string;
  position: number;
}

export interface TableAggregate {
  sum: number;
  average: number;
  min: number;
  max: number;
  count: number;
}

export interface EvaluationResult {
  success: boolean;
  error?: string;
  calculationType: 'column' | 'measure';
  // If calculationType is 'column', contains row-by-row valued results
  columnValues?: (string | number | boolean | null)[];
  // If calculationType is 'measure', contains a single aggregate result
  measureValue?: string | number | boolean | null;
  // Execution elapsed timing in ms
  elapsedMs: number;
  ast?: any;
}

export interface ChartSetup {
  xAxisColumn: string;
  yAxisColumn: string;
  chartType: 'line' | 'bar' | 'scatter';
  groupByColumn?: string;
}
