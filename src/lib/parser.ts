/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Token, RowData, TableAggregate } from '../types/formula';

// Tokenizer
export function tokenize(formula: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = formula.length;

  while (i < len) {
    const char = formula[i];

    // Skip whitespace
    if (/\s/.test(char)) {
      // If it is a word "AND" or "OR" separated by whitespace, we must not ignore it of course,
      // it will be caught below because we move i ahead.
      i++;
      continue;
    }

    // Column Reference [Column Name]
    if (char === '[') {
      const start = i;
      i++; // skip '['
      let colName = '';
      while (i < len && formula[i] !== ']') {
        colName += formula[i];
        i++;
      }
      if (i >= len) {
        throw new Error(`Unclosed column reference starting at position ${start}`);
      }
      i++; // skip ']'
      tokens.push({ type: 'COLUMN', value: colName, position: start });
      continue;
    }

    // String literal "string" or 'string'
    if (char === '"' || char === "'") {
      const start = i;
      const quote = char;
      i++; // skip quote
      let strVal = '';
      while (i < len && formula[i] !== quote) {
        // Handle escaped quotes
        if (formula[i] === '\\' && i + 1 < len && formula[i + 1] === quote) {
          strVal += quote;
          i += 2;
        } else {
          strVal += formula[i];
          i++;
        }
      }
      if (i >= len) {
        throw new Error(`Unclosed string literal starting at position ${start}`);
      }
      i++; // skip close quote
      tokens.push({ type: 'STRING', value: strVal, position: start });
      continue;
    }

    // Operators with potential 2 characters: <=, >=, <>, =
    if (char === '<' && i + 1 < len && formula[i + 1] === '=') {
      tokens.push({ type: 'OPERATOR', value: '<=', position: i });
      i += 2;
      continue;
    }
    if (char === '>' && i + 1 < len && formula[i + 1] === '=') {
      tokens.push({ type: 'OPERATOR', value: '>=', position: i });
      i += 2;
      continue;
    }
    if (char === '<' && i + 1 < len && formula[i + 1] === '>') {
      tokens.push({ type: 'OPERATOR', value: '<>', position: i });
      i += 2;
      continue;
    }

    // Single character operators
    if (['+', '-', '*', '/', '^', '&', '=', '>', '<'].includes(char)) {
      tokens.push({ type: 'OPERATOR', value: char, position: i });
      i++;
      continue;
    }

    // Parentheses & delimiters
    if (char === '(') {
      tokens.push({ type: 'PAREN_OPEN', value: '(', position: i });
      i++;
      continue;
    }
    if (char === ')') {
      tokens.push({ type: 'PAREN_CLOSE', value: ')', position: i });
      i++;
      continue;
    }
    if (char === ',') {
      tokens.push({ type: 'COMMA', value: ',', position: i });
      i++;
      continue;
    }

    // Numbers (including decimals)
    if (/[0-9]/.test(char) || (char === '.' && i + 1 < len && /[0-9]/.test(formula[i + 1]))) {
      const start = i;
      let numStr = '';
      while (i < len && (/[0-9]/.test(formula[i]) || formula[i] === '.')) {
        numStr += formula[i];
        i++;
      }
      tokens.push({ type: 'NUMBER', value: numStr, position: start });
      continue;
    }

    // Identifiers (functions or logical operators AND / OR / NOT)
    if (/[a-zA-Z_]/.test(char)) {
      const start = i;
      let ident = '';
      while (i < len && /[a-zA-Z0-9_]/.test(formula[i])) {
        ident += formula[i];
        i++;
      }
      const upperIdent = ident.toUpperCase();
      
      // Treat standalone AND / OR / NOT as operators if they are infix
      if (upperIdent === 'AND' || upperIdent === 'OR') {
        tokens.push({ type: 'OPERATOR', value: upperIdent, position: start });
      } else {
        tokens.push({ type: 'IDENTIFIER', value: ident, position: start });
      }
      continue;
    }

    // Unknown characters
    throw new Error(`Unexpected character '${char}' at position ${i}`);
  }

  tokens.push({ type: 'EOF', value: '', position: i });
  return tokens;
}

// AST Nodes
export type ASTNode =
  | { type: 'NUMBER'; value: number }
  | { type: 'STRING'; value: string }
  | { type: 'BOOLEAN'; value: boolean }
  | { type: 'COLUMN'; name: string }
  | { type: 'BINARY_OP'; operator: string; left: ASTNode; right: ASTNode }
  | { type: 'UNARY_OP'; operator: string; operand: ASTNode }
  | { type: 'FUNCTION'; name: string; args: ASTNode[] };

// Parser Class
export class FormulaParser {
  private tokens: Token[];
  private current = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token {
    return this.tokens[this.current];
  }

  private previous(): Token {
    return this.tokens[this.current - 1];
  }

  private isAtEnd(): boolean {
    return this.peek().type === 'EOF';
  }

  private check(type: Token['type'], value?: string): boolean {
    if (this.isAtEnd()) return false;
    const token = this.peek();
    if (token.type !== type) return false;
    if (value !== undefined && token.value.toUpperCase() !== value.toUpperCase()) return false;
    return true;
  }

  private advance(): Token {
    if (!this.isAtEnd()) this.current++;
    return this.previous();
  }

  private match(type: Token['type'], value?: string): boolean {
    if (this.check(type, value)) {
      this.advance();
      return true;
    }
    return false;
  }

  private consume(type: Token['type'], message: string): Token {
    if (this.check(type)) return this.advance();
    const token = this.peek();
    throw new Error(`${message} at position ${token.position} (found '${token.value || token.type}')`);
  }

  // Parse entry point
  public parse(): ASTNode {
    const expr = this.logicalOr();
    if (!this.isAtEnd()) {
      const extra = this.peek();
      throw new Error(`Unexpected extra content starting at position ${extra.position} ('${extra.value}')`);
    }
    return expr;
  }

  // Precedence Levels
  private logicalOr(): ASTNode {
    let expr = this.logicalAnd();

    while (this.match('OPERATOR', 'OR')) {
      const operator = 'OR';
      const right = this.logicalAnd();
      expr = { type: 'BINARY_OP', operator, left: expr, right };
    }

    return expr;
  }

  private logicalAnd(): ASTNode {
    let expr = this.comparison();

    while (this.match('OPERATOR', 'AND')) {
      const operator = 'AND';
      const right = this.comparison();
      expr = { type: 'BINARY_OP', operator, left: expr, right };
    }

    return expr;
  }

  private comparison(): ASTNode {
    let expr = this.stringConcat();

    const comparisonOps = ['=', '<>', '>', '<', '>=', '<='];
    while (!this.isAtEnd() && this.peek().type === 'OPERATOR' && comparisonOps.includes(this.peek().value)) {
      const operator = this.advance().value;
      const right = this.stringConcat();
      expr = { type: 'BINARY_OP', operator, left: expr, right };
    }

    return expr;
  }

  private stringConcat(): ASTNode {
    let expr = this.addition();

    while (this.match('OPERATOR', '&')) {
      const operator = '&';
      const right = this.addition();
      expr = { type: 'BINARY_OP', operator, left: expr, right };
    }

    return expr;
  }

  private addition(): ASTNode {
    let expr = this.multiplication();

    while (!this.isAtEnd() && this.peek().type === 'OPERATOR' && ['+', '-'].includes(this.peek().value)) {
      const operator = this.advance().value;
      const right = this.multiplication();
      expr = { type: 'BINARY_OP', operator, left: expr, right };
    }

    return expr;
  }

  private multiplication(): ASTNode {
    let expr = this.unary();

    while (!this.isAtEnd() && this.peek().type === 'OPERATOR' && ['*', '/'].includes(this.peek().value)) {
      const operator = this.advance().value;
      const right = this.unary();
      expr = { type: 'BINARY_OP', operator, left: expr, right };
    }

    return expr;
  }

  private unary(): ASTNode {
    if (!this.isAtEnd() && this.peek().type === 'OPERATOR' && ['+', '-'].includes(this.peek().value)) {
      const operator = this.advance().value;
      const operand = this.unary();
      return { type: 'UNARY_OP', operator, operand };
    }

    return this.exponentiation();
  }

  private exponentiation(): ASTNode {
    let expr = this.primary();

    while (this.match('OPERATOR', '^')) {
      const operator = '^';
      const right = this.unary(); // Exponentiation is right-associative
      expr = { type: 'BINARY_OP', operator, left: expr, right };
    }

    return expr;
  }

  private primary(): ASTNode {
    // Numbers
    if (this.match('NUMBER')) {
      return { type: 'NUMBER', value: parseFloat(this.previous().value) };
    }

    // Strings
    if (this.match('STRING')) {
      return { type: 'STRING', value: this.previous().value };
    }

    // Columns
    if (this.match('COLUMN')) {
      return { type: 'COLUMN', name: this.previous().value };
    }

    // Logical constants (true / false) or Functions
    if (this.match('IDENTIFIER')) {
      const identToken = this.previous();
      const name = identToken.value;
      const upperName = name.toUpperCase();

      if (upperName === 'TRUE') {
        return { type: 'BOOLEAN', value: true };
      }
      if (upperName === 'FALSE') {
        return { type: 'BOOLEAN', value: false };
      }

      // Function call e.g. SUM(...)
      this.consume('PAREN_OPEN', `Expected '(' after function name '${name}'`);
      const args: ASTNode[] = [];
      if (!this.check('PAREN_CLOSE')) {
        do {
          args.push(this.logicalOr());
        } while (this.match('COMMA'));
      }
      this.consume('PAREN_CLOSE', `Expected ')' after function arguments`);
      return { type: 'FUNCTION', name, args };
    }

    // Grouping
    if (this.match('PAREN_OPEN')) {
      const expr = this.logicalOr();
      this.consume('PAREN_CLOSE', "Expected ')' to close grouped expression");
      return expr;
    }

    throw new Error(`Expected expression at position ${this.peek().position} (found '${this.peek().value || this.peek().type}')`);
  }
}

// Function execution lookup & table context
export interface FormulaContext {
  // Current row values for calculated column
  row: RowData;
  // Whole dataset for aggregates
  rows: RowData[];
}

// Helper to convert arbitrary value to number safely
function asNumber(val: any): number {
  if (typeof val === 'number') return val;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (!val) return 0;
  const num = parseFloat(String(val));
  return isNaN(num) ? 0 : num;
}

// Helper to convert arbitrary value to boolean safely
function asBoolean(val: any): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (!val) return false;
  const str = String(val).toLowerCase().trim();
  return str === 'true' || str === '1' || str === 'yes';
}

// Compute aggregate metrics for a column in a dataset
export function calculateColumnAggregate(rows: RowData[], colName: string): TableAggregate {
  let sum = 0;
  let count = 0;
  let min = Infinity;
  let max = -Infinity;

  for (const row of rows) {
    const val = row[colName];
    if (val !== undefined && val !== null && val !== '') {
      const num = parseFloat(String(val));
      if (!isNaN(num)) {
        sum += num;
        count++;
        if (num < min) min = num;
        if (num > max) max = num;
      }
    }
  }

  // Handle empty or pure string columns gracefully
  const valid = count > 0;
  return {
    sum: valid ? sum : 0,
    average: valid ? sum / count : 0,
    min: valid ? min : 0,
    max: valid ? max : 0,
    count: rows.length, // COUNTA includes all rows, while COUNT might skip nulls.
  };
}

// AST Evaluator
export function evaluateAST(node: ASTNode, context: FormulaContext): any {
  switch (node.type) {
    case 'NUMBER':
      return node.value;
    case 'STRING':
      return node.value;
    case 'BOOLEAN':
      return node.value;

    case 'COLUMN': {
      const val = context.row[node.name];
      if (val === undefined) {
        // Try case-insensitive column match
        const lowerName = node.name.toLowerCase();
        const foundKey = Object.keys(context.row).find(k => k.toLowerCase() === lowerName);
        if (foundKey) {
          return context.row[foundKey];
        }
        throw new Error(`Referenced column [${node.name}] not found in raw data`);
      }
      return val;
    }

    case 'UNARY_OP': {
      const val = evaluateAST(node.operand, context);
      if (node.operator === '-') {
        return -asNumber(val);
      }
      return asNumber(val);
    }

    case 'BINARY_OP': {
      // Short circuit logic for AND and OR
      if (node.operator === 'AND') {
        return asBoolean(evaluateAST(node.left, context)) && asBoolean(evaluateAST(node.right, context));
      }
      if (node.operator === 'OR') {
        return asBoolean(evaluateAST(node.left, context)) || asBoolean(evaluateAST(node.right, context));
      }

      const left = evaluateAST(node.left, context);
      const right = evaluateAST(node.right, context);

      switch (node.operator) {
        case '+':
          return asNumber(left) + asNumber(right);
        case '-':
          return asNumber(left) - asNumber(right);
        case '*':
          return asNumber(left) * asNumber(right);
        case '/': {
          const denom = asNumber(right);
          if (denom === 0) return '#DIV/0!';
          return asNumber(left) / denom;
        }
        case '^':
          return Math.pow(asNumber(left), asNumber(right));
        case '&':
          // Standard DAX string joining
          return String(left ?? '') + String(right ?? '');

        // Comparisons
        case '=': {
          if (typeof left === 'number' && typeof right === 'number') return left === right;
          return String(left).toLowerCase() === String(right).toLowerCase();
        }
        case '<>': {
          if (typeof left === 'number' && typeof right === 'number') return left !== right;
          return String(left).toLowerCase() !== String(right).toLowerCase();
        }
        case '>':
          return asNumber(left) > asNumber(right);
        case '<':
          return asNumber(left) < asNumber(right);
        case '>=':
          return asNumber(left) >= asNumber(right);
        case '<=':
          return asNumber(left) <= asNumber(right);

        default:
          throw new Error(`Unsupported operator ${node.operator}`);
      }
    }

    case 'FUNCTION': {
      const funcName = node.name.toUpperCase();
      const args = node.args;

      // 1. Conditional & Control Flow
      if (funcName === 'IF') {
        if (args.length !== 2 && args.length !== 3) {
          throw new Error('IF function expects 2 or 3 arguments');
        }
        const cond = asBoolean(evaluateAST(args[0], context));
        if (cond) {
          return evaluateAST(args[1], context);
        } else {
          return args[2] ? evaluateAST(args[2], context) : null;
        }
      }

      if (funcName === 'SWITCH') {
        // Syntax: SWITCH(expression, value1, result1, value2, result2, ..., [default])
        if (args.length < 3) {
          throw new Error('SWITCH function expects at least 3 arguments');
        }
        const exprValue = evaluateAST(args[0], context);
        const hasDefault = args.length % 2 === 0;
        const caseCount = Math.floor((args.length - 1) / 2);

        for (let c = 0; c < caseCount; c++) {
          const caseVal = evaluateAST(args[1 + c * 2], context);
          
          // Match standard typing
          let match = false;
          if (typeof exprValue === 'number' && typeof caseVal === 'number') {
            match = exprValue === caseVal;
          } else {
            match = String(exprValue).toLowerCase() === String(caseVal).toLowerCase();
          }

          if (match) {
            return evaluateAST(args[2 + c * 2], context);
          }
        }

        if (hasDefault) {
          return evaluateAST(args[args.length - 1], context);
        }
        return null;
      }

      if (funcName === 'COALESCE') {
        if (args.length === 0) throw new Error('COALESCE function expects at least 1 argument');
        for (const arg of args) {
          const val = evaluateAST(arg, context);
          if (val !== null && val !== undefined && val !== '') {
            return val;
          }
        }
        return null;
      }

      if (funcName === 'ISBLANK') {
        if (args.length !== 1) throw new Error('ISBLANK function expects exactly 1 argument');
        const val = evaluateAST(args[0], context);
        return val === null || val === undefined || val === '';
      }

      // 2. Mathematical Functions
      if (funcName === 'DIVIDE') {
        // DIVIDE(numerator, denominator, [alternateresult])
        if (args.length !== 2 && args.length !== 3) {
          throw new Error('DIVIDE function expects 2 or 3 arguments');
        }
        const num = asNumber(evaluateAST(args[0], context));
        const den = asNumber(evaluateAST(args[1], context));
        if (den === 0) {
          return args[2] !== undefined ? evaluateAST(args[2], context) : null;
        }
        return num / den;
      }

      if (funcName === 'ABS') {
        if (args.length !== 1) throw new Error('ABS function expects exactly 1 argument');
        return Math.abs(asNumber(evaluateAST(args[0], context)));
      }

      if (funcName === 'ROUND') {
        if (args.length !== 2) throw new Error('ROUND function expects exactly 2 arguments (value, decimals)');
        const val = asNumber(evaluateAST(args[0], context));
        const decs = asNumber(evaluateAST(args[1], context));
        const factor = Math.pow(10, decs);
        return Math.round(val * factor) / factor;
      }

      if (funcName === 'INT') {
        if (args.length !== 1) throw new Error('INT function expects exactly 1 argument');
        return Math.floor(asNumber(evaluateAST(args[0], context)));
      }

      if (funcName === 'SQRT') {
        if (args.length !== 1) throw new Error('SQRT function expects exactly 1 argument');
        const v = asNumber(evaluateAST(args[0], context));
        if (v < 0) return '#NUM!';
        return Math.sqrt(v);
      }

      // Statistical prefix support
      if (funcName === 'MIN' || funcName === 'MAX') {
        if (args.length === 0) throw new Error(`${funcName} expects at least 1 argument`);
        
        // Check if there is exactly 1 argument and it is a COLUMN node
        // In that case, treat as a table aggregate. E.g. MIN([UnitPrice])
        if (args.length === 1 && args[0].type === 'COLUMN') {
          const colNode = args[0] as { type: 'COLUMN'; name: string };
          const agg = calculateColumnAggregate(context.rows, colNode.name);
          return funcName === 'MIN' ? agg.min : agg.max;
        }

        // Otherwise treat as cell-level comparison e.g. MIN(val1, val2)
        const evaluated = args.map(a => asNumber(evaluateAST(a, context)));
        return funcName === 'MIN' ? Math.min(...evaluated) : Math.max(...evaluated);
      }

      // 3. String Operations
      if (funcName === 'CONCATENATE') {
        if (args.length !== 2) throw new Error('CONCATENATE function expects exactly 2 arguments');
        return String(evaluateAST(args[0], context) ?? '') + String(evaluateAST(args[1], context) ?? '');
      }

      if (funcName === 'UPPER') {
        if (args.length !== 1) throw new Error('UPPER function expects exactly 1 argument');
        return String(evaluateAST(args[0], context) ?? '').toUpperCase();
      }

      if (funcName === 'LOWER') {
        if (args.length !== 1) throw new Error('LOWER function expects exactly 1 argument');
        return String(evaluateAST(args[0], context) ?? '').toLowerCase();
      }

      if (funcName === 'LEN') {
        if (args.length !== 1) throw new Error('LEN function expects exactly 1 argument');
        return String(evaluateAST(args[0], context) ?? '').length;
      }

      if (funcName === 'LEFT') {
        if (args.length !== 2) throw new Error('LEFT function expects exactly 2 arguments (text, num_chars)');
        const text = String(evaluateAST(args[0], context) ?? '');
        const count = Math.max(0, asNumber(evaluateAST(args[1], context)));
        return text.substring(0, count);
      }

      if (funcName === 'RIGHT') {
        if (args.length !== 2) throw new Error('RIGHT function expects exactly 2 arguments (text, num_chars)');
        const text = String(evaluateAST(args[0], context) ?? '');
        const count = Math.max(0, asNumber(evaluateAST(args[1], context)));
        return text.substring(Math.max(0, text.length - count));
      }

      if (funcName === 'MID') {
        if (args.length !== 3) throw new Error('MID function expects exactly 3 arguments (text, start_num, num_chars)');
        const text = String(evaluateAST(args[0], context) ?? '');
        const start = Math.max(1, asNumber(evaluateAST(args[1], context))) - 1; // 1-indexed in spreadsheets
        const count = Math.max(0, asNumber(evaluateAST(args[2], context)));
        return text.substring(start, start + count);
      }

      // 4. Date Functions
      if (funcName === 'YEAR' || funcName === 'MONTH' || funcName === 'DAY') {
        if (args.length !== 1) throw new Error(`${funcName} expects exactly 1 date argument`);
        const valStr = String(evaluateAST(args[0], context));
        const dateObj = new Date(valStr);
        if (isNaN(dateObj.getTime())) return null;

        if (funcName === 'YEAR') return dateObj.getFullYear();
        if (funcName === 'MONTH') return dateObj.getMonth() + 1; // 1-12
        return dateObj.getDate(); // 1-31
      }

      if (funcName === 'DATEDIFF') {
        // DATEDIFF(date1, date2, interval) where interval = "DAY" | "MONTH" | "YEAR"
        if (args.length !== 3) throw new Error('DATEDIFF expects 3 arguments: date1, date2, interval');
        const dt1 = new Date(String(evaluateAST(args[0], context)));
        const dt2 = new Date(String(evaluateAST(args[1], context)));
        const interval = String(evaluateAST(args[2], context)).toUpperCase().replace(/["']/g, '');

        if (isNaN(dt1.getTime()) || isNaN(dt2.getTime())) {
          return null;
        }

        const diffMs = dt2.getTime() - dt1.getTime();

        if (interval === 'DAY' || interval === 'DAYS') {
          return Math.floor(diffMs / (1000 * 60 * 60 * 24));
        }
        if (interval === 'MONTH' || interval === 'MONTHS') {
          return (dt2.getFullYear() - dt1.getFullYear()) * 12 + (dt2.getMonth() - dt1.getMonth());
        }
        if (interval === 'YEAR' || interval === 'YEARS') {
          return dt2.getFullYear() - dt1.getFullYear();
        }
        throw new Error(`DATEDIFF interval must be "DAY", "MONTH", or "YEAR"`);
      }

      // 5. Aggregates (Measures over the whole table)
      // Syntax: SUM([FieldName]), AVERAGE([FieldName]), COUNT([FieldName])
      const aggregateFunctions = ['SUM', 'AVERAGE', 'COUNT', 'COUNTA'];
      if (aggregateFunctions.includes(funcName)) {
        if (args.length !== 1) {
          throw new Error(`${funcName} function expects exactly 1 column reference argument`);
        }
        const firstArg = args[0];
        if (firstArg.type !== 'COLUMN') {
          throw new Error(`${funcName} argument must be a column reference, e.g. [Sales]`);
        }
        
        const agg = calculateColumnAggregate(context.rows, firstArg.name);
        if (funcName === 'SUM') return agg.sum;
        if (funcName === 'AVERAGE') return agg.average;
        if (funcName === 'COUNT') return agg.count;
        if (funcName === 'COUNTA') return agg.count;
      }

      throw new Error(`Unknown function name '${funcName}'`);
    }

    default:
      throw new Error(`Unsupported node type '${(node as any).type}'`);
  }
}

// Complete evaluation pipeline for a formula over a data snippet
export function runCalculation(
  formula: string,
  rows: RowData[],
  type: 'column' | 'measure'
): any {
  const start = performance.now();
  try {
    if (!formula.trim()) {
      return {
        success: false,
        error: 'Empty formula expression',
        calculationType: type,
        elapsedMs: Math.round(performance.now() - start),
      };
    }

    const tokens = tokenize(formula);
    const parser = new FormulaParser(tokens);
    const ast = parser.parse();

    if (type === 'column') {
      // Row by row calculation
      const columnValues = rows.map(row => {
        const context: FormulaContext = { row, rows };
        const val = evaluateAST(ast, context);
        if (val === Infinity || val === -Infinity || (typeof val === 'number' && isNaN(val))) {
          return '#NUM!';
        }
        return val;
      });

      return {
        success: true,
        calculationType: 'column',
        columnValues,
        elapsedMs: Math.round((performance.now() - start) * 10) / 10,
        ast, // returned for debugger tree visualizing
      };
    } else {
      // Single summary value computed under tableset context
      // For measures, we construct a virtual average/first row to bind column names relative to the context,
      // but standard DAX evaluates with aggregate calls.
      const virtualRow = rows.length > 0 ? rows[0] : {};
      const context: FormulaContext = { row: virtualRow, rows };
      const measureValue = evaluateAST(ast, context);

      return {
        success: true,
        calculationType: 'measure',
        measureValue: measureValue === Infinity || measureValue === -Infinity || (typeof measureValue === 'number' && isNaN(measureValue)) ? '#NUM!' : measureValue,
        elapsedMs: Math.round((performance.now() - start) * 10) / 10,
        ast,
      };
    }
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Syntax or evaluation error',
      calculationType: type,
      elapsedMs: Math.round((performance.now() - start) * 10) / 10,
    };
  }
}
