/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Terminal, 
  Info, 
  Table, 
  Network, 
  Workflow, 
  Sparkles, 
  X, 
  AlertTriangle,
  Clock,
  HelpCircle,
  Hash,
  Type,
  ToggleLeft,
  ChevronRight,
  ChevronDown
} from 'lucide-react';
import { ColumnDefinition, EvaluationResult } from '../types/formula';
import { ASTNode } from '../lib/parser';

interface FormulaEditorProps {
  formula: string;
  columns: ColumnDefinition[];
  result?: EvaluationResult;
  calculationType: 'column' | 'measure';
  onChangeFormula: (val: string) => void;
  onChangeCalculationType: (type: 'column' | 'measure') => void;
  onExecute: () => void;
}

const POPULAR_FUNCTIONS = [
  'IF', 'SWITCH', 'DIVIDE', 'ROUND', 'AND', 'OR', 'NOT', 'COALESCE', 'ISBLANK',
  'SUM', 'AVERAGE', 'COUNT', 'COUNTA', 'MIN', 'MAX', 'ABS', 'INT', 'SQRT',
  'CONCATENATE', 'UPPER', 'LOWER', 'LEN', 'LEFT', 'RIGHT', 'MID',
  'YEAR', 'MONTH', 'DAY', 'DATEDIFF'
];

export default function FormulaEditor({
  formula,
  columns,
  result,
  calculationType,
  onChangeFormula,
  onChangeCalculationType,
  onExecute
}: FormulaEditorProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<{ value: string; type: 'function' | 'column'; desc?: string }[]>([]);
  const [showASTVisualizer, setShowASTVisualizer] = useState(false);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  // Monitor formula and trigger real-time autocompletes
  useEffect(() => {
    if (!formula) {
      setShowSuggestions(false);
      return;
    }

    const words = formula.split(/[\s,()+\-*/&^]/);
    const lastWord = words[words.length - 1];

    if (lastWord.startsWith('[')) {
      // Suggesting columns
      const colSearch = lastWord.slice(1).toUpperCase();
      const colSuggestions = columns
        .filter(c => c.name.toUpperCase().startsWith(colSearch))
        .map(c => ({
          value: `[${c.name}]`,
          type: 'column' as const,
          desc: `Data type: ${c.type}`
        }));
      setSuggestions(colSuggestions);
      setShowSuggestions(colSuggestions.length > 0);
    } else if (lastWord.trim().length > 0 && /^[a-zA-Z]+$/.test(lastWord)) {
      // Suggesting functions
      const funcSearch = lastWord.toUpperCase();
      const funcSuggestions = POPULAR_FUNCTIONS
        .filter(f => f.startsWith(funcSearch))
        .map(f => ({
          value: `${f}(`,
          type: 'function' as const,
          desc: 'Built-in Logical expression'
        }));
      setSuggestions(funcSuggestions);
      setShowSuggestions(funcSuggestions.length > 0);
    } else {
      setShowSuggestions(false);
    }
  }, [formula, columns]);

  const insertSuggestion = (suggestion: string) => {
    if (!editorRef.current) return;

    const textarea = editorRef.current;
    const startPos = textarea.selectionStart;
    const text = textarea.value;

    // Find start of last word to replace
    let replaceStart = startPos;
    while (replaceStart > 0 && !/[\s,()+\-*/&^]/.test(text[replaceStart - 1])) {
      replaceStart--;
    }

    const before = text.substring(0, replaceStart);
    const after = text.substring(startPos);
    
    const newFormula = before + suggestion + after;
    onChangeFormula(newFormula);
    setShowSuggestions(false);

    // Reposition cursor
    setTimeout(() => {
      textarea.focus();
      const newCursorPos = replaceStart + suggestion.length;
      textarea.setSelectionRange(newCursorPos, newCursorPos);
    }, 50);
  };

  // Build key-value mapping of formulas to practice logic
  const handleRecommendationClick = (rec: string) => {
    onChangeFormula(rec);
  };

  // AST Recursive Visualizer Node Renderer
  const renderASTNode = (node: ASTNode, depth = 0): React.ReactNode => {
    const spaceOffset = depth * 16;
    
    switch (node.type) {
      case 'NUMBER':
        return (
          <div key={Math.random()} className="flex items-center gap-1.5 py-0.5" style={{ paddingLeft: `${spaceOffset}px` }}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            <span className="text-[10px] text-slate-500 font-mono">Value:</span>
            <span className="text-[11px] font-mono text-emerald-300 font-bold">{node.value}</span>
          </div>
        );
      case 'STRING':
        return (
          <div key={Math.random()} className="flex items-center gap-1.5 py-0.5" style={{ paddingLeft: `${spaceOffset}px` }}>
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
            <span className="text-[10px] text-slate-500 font-mono">String:</span>
            <span className="text-[11px] font-mono text-indigo-300 font-semibold">"{node.value}"</span>
          </div>
        );
      case 'BOOLEAN':
        return (
          <div key={Math.random()} className="flex items-center gap-1.5 py-0.5" style={{ paddingLeft: `${spaceOffset}px` }}>
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
            <span className="text-[10px] text-slate-500 font-mono">Boolean:</span>
            <span className="text-[11px] font-mono text-orange-300 uppercase font-bold">{String(node.value)}</span>
          </div>
        );
      case 'COLUMN':
        return (
          <div key={Math.random()} className="flex items-center gap-1.5 py-0.5" style={{ paddingLeft: `${spaceOffset}px` }}>
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
            <span className="text-[10px] text-slate-500 font-mono">Column Reference:</span>
            <span className="text-[11px] font-mono text-cyan-300">[{node.name}]</span>
          </div>
        );
      case 'UNARY_OP':
        return (
          <div key={Math.random()} className="py-0.5" style={{ paddingLeft: `${spaceOffset}px` }}>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded bg-amber-400"></span>
              <span className="text-[10px] text-slate-500 font-mono">Unary Op:</span>
              <span className="text-[11px] font-mono text-amber-300 font-bold bg-amber-500/10 px-1 py-0.2 rounded">{node.operator}</span>
            </div>
            <div className="border-l border-slate-800 ml-1.5 my-0.5">
              {renderASTNode(node.operand, depth + 1)}
            </div>
          </div>
        );
      case 'BINARY_OP':
        return (
          <div key={Math.random()} className="py-0.5" style={{ paddingLeft: `${spaceOffset}px` }}>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded bg-pink-400"></span>
              <span className="text-[10px] text-slate-500 font-mono">Binary Op:</span>
              <span className="text-[11px] font-mono text-pink-300 font-bold bg-pink-500/10 px-1.5 py-0.2 rounded">{node.operator}</span>
            </div>
            <div className="border-l border-slate-800 ml-1.5 my-0.5">
              {renderASTNode(node.left, depth + 1)}
              {renderASTNode(node.right, depth + 1)}
            </div>
          </div>
        );
      case 'FUNCTION':
        return (
          <div key={Math.random()} className="py-0.5" style={{ paddingLeft: `${spaceOffset}px` }}>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded bg-sky-400"></span>
              <span className="text-[10px] text-slate-500 font-mono">Function Execute:</span>
              <span className="text-[11px] font-mono text-sky-300 font-bold bg-sky-500/10 px-1.5 py-0.2 rounded">{node.name.toUpperCase()}()</span>
            </div>
            <div className="border-l border-slate-800 ml-1.5 my-0.5 space-y-0.5">
              {node.args.map((arg, idx) => (
                <div key={idx} className="relative">
                  <span className="absolute -left-1.5 top-2 text-[8px] text-slate-600 font-mono">arg{idx+1}</span>
                  {renderASTNode(arg, depth + 1)}
                </div>
              ))}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div id="formula-editor-container" className="flex flex-col bg-slate-950 border border-slate-850 rounded-2xl p-5 shadow-2xl relative">
      {/* Editor Header / Controller */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-indigo-400" />
          <h2 id="formula-bar-title" className="text-[11px] font-bold text-slate-500 uppercase tracking-widest font-sans">
            Logical Expression / DAX Editor
          </h2>
        </div>

        {/* Calculation Mode Toggle */}
        <div className="flex items-center gap-1 bg-slate-900/60 p-1 rounded-xl border border-slate-800">
          <button
            id="btn-calc-type-column"
            onClick={() => onChangeCalculationType('column')}
            className={`px-3 py-1 text-[10px] uppercase tracking-wider font-bold rounded-lg font-sans transition-all shrink-0 cursor-pointer ${
              calculationType === 'column' 
                ? 'bg-indigo-600 text-white shadow-md' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            Row Calculated Column
          </button>
          <button
            id="btn-calc-type-measure"
            onClick={() => onChangeCalculationType('measure')}
            className={`px-3 py-1 text-[10px] uppercase tracking-wider font-bold rounded-lg font-sans transition-all shrink-0 cursor-pointer ${
              calculationType === 'measure' 
                ? 'bg-indigo-600 text-white shadow-md' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            Table Summary Measure
          </button>
        </div>
      </div>

      {/* Editor Slate Window */}
      <div className="relative flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden focus-within:border-slate-700/80 focus-within:ring-1 focus-within:ring-indigo-500/30 transition-all">
        {/* Math fx Label Symbol */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-950/60 text-slate-400 text-[11px] font-mono border-b border-slate-850">
          <div className="flex items-center gap-2">
            <span className="text-indigo-400 font-extrabold italic font-sans text-sm tracking-tight">fx</span>
            <span className="text-slate-400 font-sans tracking-wide">Write mathematical custom formulas</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-indigo-400 font-mono flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
              Auto-compile: On
            </span>
          </div>
        </div>

        {/* Textarea Input Formula */}
        <div className="relative flex">
          {/* Mock line numbers for true dev atmosphere */}
          <div className="bg-slate-950/40 px-3 py-3.5 select-none font-mono text-[11px] text-slate-600 text-right space-y-1 border-r border-slate-850/40">
            <div>1</div>
            <div>2</div>
            <div>3</div>
          </div>
          <textarea
            ref={editorRef}
            id="formula-input"
            rows={3}
            value={formula}
            onChange={(e) => onChangeFormula(e.target.value)}
            placeholder="Type your logical formula here... e.g. [UnitPrice] * [Quantity] * (1 - [Discount])"
            className="w-full font-mono text-[13px] leading-relaxed p-3.5 bg-transparent border-0 ring-0 focus:outline-none text-slate-100 placeholder-slate-600 resize-none h-24"
          />

          {/* Autocomplete suggestions popup overlay */}
          {showSuggestions && suggestions.length > 0 && (
            <div 
              id="autocomplete-dropdown"
              className="absolute left-10 bottom-full mb-1 w-64 bg-slate-950 border border-slate-800 rounded-xl shadow-[0_10px_35px_rgba(0,0,0,0.6)] z-20 max-h-48 overflow-y-auto divide-y divide-slate-900 custom-scrollbar animate-fade-in"
            >
              {suggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  id={`suggest-${idx}`}
                  onClick={() => insertSuggestion(suggestion.value)}
                  className="w-full text-left px-3 py-2 text-[11px] font-mono hover:bg-slate-900 flex items-center justify-between text-slate-200 transition-colors cursor-pointer"
                >
                  <span className={suggestion.type === 'column' ? 'text-cyan-400' : 'text-sky-300 font-bold'}>
                    {suggestion.value}
                  </span>
                  <span className="text-[9px] text-slate-500 tracking-tight font-sans">
                    {suggestion.desc}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Trigger Execute Footer inside Formula Bar */}
        <div className="flex justify-between items-center px-4 py-2.5 bg-slate-950/40 border-t border-slate-850">
          <div className="flex gap-2">
            <button
              id="btn-toggle-ast"
              onClick={() => setShowASTVisualizer(!showASTVisualizer)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-sans font-bold rounded-xl border transition-all cursor-pointer uppercase tracking-wider ${
                showASTVisualizer 
                  ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30' 
                  : 'text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700/80'
              }`}
            >
              <Workflow className="w-3.5 h-3.5 text-indigo-400" />
              <span>Evaluate Tree</span>
            </button>
          </div>

          <button
            id="btn-execute-formula"
            onClick={onExecute}
            className="flex items-center gap-1.5 px-4.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 hover:scale-[1.01] active:scale-[0.99] transition-all text-white font-sans text-xs font-bold rounded-xl shadow-lg cursor-pointer shadow-indigo-950/40"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Validate & Execute</span>
          </button>
        </div>
      </div>

      {/* Compiler feedback section */}
      {result && (
        <div className="mt-3.5">
          {result.success ? (
            <div id="evaluation-success-alert" className="p-3.5 bg-emerald-500/5 border border-emerald-500/20 rounded-xl flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-[11px] font-sans">
                <div className="font-bold text-emerald-400 uppercase tracking-widest text-[9px] mb-1">Execution Passed</div>
                {result.calculationType === 'measure' ? (
                  <div className="text-slate-300">
                    Formula calculated single summary measure metric value: <code className="font-mono text-emerald-300 font-bold text-xs ml-1 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/15">{String(result.measureValue ?? 'BLANK')}</code>
                  </div>
                ) : (
                  <div className="text-slate-300">
                    Formula successfully computed column rows! Row values highlighted on the data grid.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div id="evaluation-failed-alert" className="p-3.5 bg-rose-500/5 border border-rose-500/20 rounded-xl flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-[11px] font-sans">
                <div className="font-bold text-rose-400 uppercase tracking-widest text-[9px] mb-1">Syntax / Evaluation Fail</div>
                <div className="text-slate-300 font-mono text-[10.5px] break-all leading-relaxed">
                  {result.error}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AST collapsible visualizer board */}
      {showASTVisualizer && (
        <div id="ast-visualizer-panel" className="mt-4 p-4 bg-slate-900/60 border border-slate-800 rounded-2xl animate-fade-in divide-y divide-slate-850">
          <div className="flex items-center justify-between pb-2.5 mb-2.5">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest font-sans">
              Logic Parsing Graph (Abstract Syntax Tree)
            </span>
            <span className="text-[9px] text-slate-500 font-sans">
              Calculation operators nested inside memory
            </span>
          </div>

          <div className="pt-2.5 font-mono text-[11px] max-h-56 overflow-y-auto custom-scrollbar leading-loose text-slate-300">
            {result?.ast ? (
              renderASTNode(result.ast)
            ) : (
              <div className="text-center py-4 text-slate-500 text-xs font-sans">
                Run formula to compile and inspect parsing graph tree.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
