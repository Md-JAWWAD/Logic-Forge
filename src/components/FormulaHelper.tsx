/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { HelpCircle, Terminal, Copy, Check, ChevronDown, ChevronRight } from 'lucide-react';

interface FunctionDoc {
  name: string;
  category: 'Logical' | 'Math' | 'Text' | 'Date' | 'Aggregate';
  syntax: string;
  description: string;
  example: string;
  output: string;
}

const FUNCTION_DOCS: FunctionDoc[] = [
  // Logical
  {
    name: 'IF',
    category: 'Logical',
    syntax: 'IF(condition, value_if_true, [value_if_false])',
    description: 'Checks a condition, and returns one value when TRUE, otherwise returns a second value.',
    example: 'IF([Quantity] > 20, "High Volume", "Standard")',
    output: '"High Volume" or "Standard" depending on row Quantity',
  },
  {
    name: 'SWITCH',
    category: 'Logical',
    syntax: 'SWITCH(expression, value1, result1, value2, result2, ..., [default])',
    description: 'Evaluates an expression against a list of values and returns one of multiple possible results.',
    example: 'SWITCH([Segment], "Corporate", 0.15, "Consumer", 0.05, 0.00)',
    output: '0.15 for Corporate, 0.05 for Consumer, otherwise 0',
  },
  {
    name: 'AND / OR',
    category: 'Logical',
    syntax: 'expression1 AND expression2',
    description: 'Returns TRUE if both or any conditions are met. Can also be utilized as functions: AND(exp1, exp2) and OR(exp1, exp2).',
    example: '[ActiveDays] > 15 AND [SessionMinutes] > 500',
    output: 'true if user is highly active on both dimensions',
  },
  {
    name: 'COALESCE',
    category: 'Logical',
    syntax: 'COALESCE(value1, value2, ...)',
    description: 'Returns the first non-blank, non-null value from the argument list.',
    example: 'COALESCE([LicenseTier], "Trial")',
    output: 'Returns dynamic tier or defaults to "Trial"',
  },
  {
    name: 'ISBLANK',
    category: 'Logical',
    syntax: 'ISBLANK(value)',
    description: 'Checks whether a value is blank/null and returns TRUE or FALSE.',
    example: 'ISBLANK([OrderDate])',
    output: 'true if OrderDate is missing, false otherwise',
  },
  // Math
  {
    name: 'DIVIDE',
    category: 'Math',
    syntax: 'DIVIDE(numerator, denominator, [alternateresult])',
    description: 'Safe division operation with automatic handling of division-by-zero errors.',
    example: 'DIVIDE([UnitPrice] - [UnitCost], [UnitPrice], 0)',
    output: 'Percentage profit margin, returns 0 if UnitPrice is zero',
  },
  {
    name: 'ROUND',
    category: 'Math',
    syntax: 'ROUND(value, decimals)',
    description: 'Rounds a number to the specified number of decimal positions.',
    example: 'ROUND([UnitPrice] * 1.12, 2)',
    output: 'Unit price with 12% markup rounded to 2 decimal places',
  },
  {
    name: 'INT',
    category: 'Math',
    syntax: 'INT(value)',
    description: 'Rounds a number down to the nearest integer.',
    example: 'INT([ActiveDays] / 7)',
    output: 'Whole weeks active represents by integer',
  },
  {
    name: 'SQRT',
    category: 'Math',
    syntax: 'SQRT(value)',
    description: 'Returns the square root of a positive numeric value.',
    example: 'SQRT([SessionMinutes])',
    output: 'Square root of elapsed session minutes',
  },
  // Text
  {
    name: 'CONCATENATE',
    category: 'Text',
    syntax: 'CONCATENATE(text1, text2)',
    description: 'Joins two text strings into one string. You can also utilize the "&" operator.',
    example: 'CONCATENATE([Username], "@saas.com")',
    output: '"alex_k@saas.com" (same as [Username] & "@saas.com")',
  },
  {
    name: 'UPPER / LOWER',
    category: 'Text',
    syntax: 'UPPER(text) / LOWER(text)',
    description: 'Converts a text string to all letter capitals or lower case characters.',
    example: 'UPPER([Segment])',
    output: '"CORPORATE" if Segment is corporate',
  },
  {
    name: 'LEFT / RIGHT',
    category: 'Text',
    syntax: 'LEFT(text, num_chars) / RIGHT(text, num_chars)',
    description: 'Extracts a specific quantity of characters from the start or end of text string.',
    example: 'LEFT([TxnID], 3)',
    output: '"TXN" if ID matches pattern "TXN-001"',
  },
  {
    name: 'MID',
    category: 'Text',
    syntax: 'MID(text, start_num, num_chars)',
    description: 'Returns characters from the middle of a text string, given a starting position and length.',
    example: 'MID([TxnID], 5, 3)',
    output: '"001" if input is "TXN-001"',
  },
  // Date
  {
    name: 'DATEDIFF',
    category: 'Date',
    syntax: 'DATEDIFF(date1, date2, interval)',
    description: 'Calculates structural gap between two dates in "DAY", "MONTH", or "YEAR" intervals.',
    example: 'DATEDIFF([SignupDate], "2026-06-01", "DAY")',
    output: 'Integer number of days elapsed since signup',
  },
  {
    name: 'YEAR / MONTH / DAY',
    category: 'Date',
    syntax: 'YEAR(date_string)',
    description: 'Extracts the Year, Month (1-12), or Day (1-31) integers from a valid date string.',
    example: 'MONTH([OrderDate])',
    output: '5 if OrderDate represents May 5th',
  },
  // Aggregate
  {
    name: 'SUM',
    category: 'Aggregate',
    syntax: 'SUM([Column])',
    description: 'Adds up all the numerical cells inside a specific column of the dataset.',
    example: 'SUM([Quantity])',
    output: 'Consolidated sum of Quantities purchased',
  },
  {
    name: 'AVERAGE',
    category: 'Aggregate',
    syntax: 'AVERAGE([Column])',
    description: 'Finds the arithmetic average value of all cells inside a specific numerical column.',
    example: 'AVERAGE([UnitPrice])',
    output: 'Average catalog price of matched items',
  }
];

interface FormulaHelperProps {
  onCopyExample: (example: string) => void;
}

export default function FormulaHelper({ onCopyExample }: FormulaHelperProps) {
  const [copiedItem, setCopiedItem] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'Logical' | 'Math' | 'Text' | 'Date' | 'Aggregate' | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedDoc, setExpandedDoc] = useState<string | null>('IF');

  const categories: ('All' | 'Logical' | 'Math' | 'Text' | 'Date' | 'Aggregate')[] = [
    'All', 'Logical', 'Math', 'Text', 'Date', 'Aggregate'
  ];

  const handleCopy = (example: string, name: string) => {
    onCopyExample(example);
    setCopiedItem(name);
    setTimeout(() => setCopiedItem(null), 1500);
  };

  const filteredDocs = FUNCTION_DOCS.filter(doc => {
    const matchesCategory = activeCategory === 'All' || doc.category === activeCategory;
    const matchesSearch = doc.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          doc.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          doc.syntax.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div id="formula-helper-root" className="flex flex-col bg-slate-950 border border-slate-850 rounded-2xl overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="p-4 border-b border-slate-850 flex items-center gap-2 bg-slate-900/10">
        <HelpCircle id="icon-help" className="w-4.5 h-4.5 text-indigo-400" />
        <h2 id="heading-help" className="text-[11px] font-bold text-slate-550 uppercase tracking-widest font-sans">
          Formula & DAX Glossary
        </h2>
      </div>

      {/* Search Input */}
      <div className="p-3 border-b border-slate-850 bg-slate-900/5">
        <input
          id="search-docs"
          type="text"
          placeholder="Search logical functions..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-550 focus:ring-1 focus:ring-indigo-500/20 text-slate-200 placeholder-slate-550 font-sans transition-colors"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 p-2.5 bg-slate-900/20 overflow-x-auto scrollbar-none border-b border-slate-850">
        {categories.map(cat => (
          <button
            key={cat}
            id={`tab-cat-${cat.toLowerCase()}`}
            onClick={() => setActiveCategory(cat)}
            className={`px-3 py-1 text-[10px] uppercase tracking-wider font-bold rounded-xl font-sans transition-all shrink-0 cursor-pointer ${
              activeCategory === cat 
                ? 'bg-indigo-650 text-white shadow-md border border-indigo-500/20' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-transparent'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Docs List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
        {filteredDocs.length === 0 ? (
          <div className="text-center py-6 text-slate-500 text-xs font-sans">
            No matching logical helper found.
          </div>
        ) : (
          filteredDocs.map(doc => {
            const isExpanded = expandedDoc === doc.name;
            return (
              <div 
                key={doc.name} 
                id={`doc-card-${doc.name.replace(/[^a-zA-Z]/g, '').toLowerCase()}`}
                className="bg-slate-950 border border-slate-800/80 rounded overflow-hidden hover:border-slate-700/80 transition-colors"
              >
                {/* Header Summary */}
                <button
                  id={`btn-toggle-doc-${doc.name.replace(/[^a-zA-Z]/g, '').toLowerCase()}`}
                  onClick={() => setExpandedDoc(isExpanded ? null : doc.name)}
                  className="w-full text-left p-2.5 flex items-center justify-between text-xs font-sans hover:bg-slate-900/50"
                >
                  <div className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <span className="font-bold text-slate-100">{doc.name}</span>
                    <span className="text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded tracking-wide">
                      {doc.category}
                    </span>
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>

                {/* Expanded details */}
                {isExpanded && (
                  <div className="px-3 pb-3 pt-1 border-t border-slate-900 text-xs font-sans space-y-2.5 bg-slate-900/10">
                    <div>
                      <span className="block text-[10px] text-indigo-400 font-semibold tracking-wider uppercase mb-0.5">Syntax</span>
                      <code className="block bg-slate-950/70 p-1.5 rounded font-mono text-[10px] text-indigo-200 border border-slate-900">
                        {doc.syntax}
                      </code>
                    </div>

                    <div>
                      <span className="block text-[10px] text-slate-500 font-semibold tracking-wider uppercase mb-0.5">Description</span>
                      <p className="text-slate-300 text-[11px] leading-relaxed">
                        {doc.description}
                      </p>
                    </div>

                    <div className="py-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="block text-[10px] text-emerald-400 font-semibold tracking-wider uppercase">Example Usage</span>
                        <button
                          id={`btn-copy-doc-ex-${doc.name.replace(/[^a-zA-Z]/g, '').toLowerCase()}`}
                          onClick={() => handleCopy(doc.example, doc.name)}
                          className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-white transition-colors"
                        >
                          {copiedItem === doc.name ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-2.5 h-2.5" />
                              <span>Copy Ex</span>
                            </>
                          )}
                        </button>
                      </div>
                      <code className="block bg-slate-950 p-2 rounded font-mono text-[10px] text-emerald-300 break-all select-all">
                        {doc.example}
                      </code>
                      <span className="block text-[9px] text-slate-500 italic mt-1 pl-1">
                        Returns: {doc.output}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Useful tips footer */}
      <div className="p-4.5 border-t border-slate-850 bg-slate-900/10 text-[10px] text-slate-450 font-sans leading-relaxed">
        <span className="font-bold text-slate-300 block mb-1">Tip for Column Ref</span>
        Wrap column identifiers in square brackets, e.g. <code className="font-mono text-slate-100 text-[9px] bg-slate-900 px-1 py-0.5 rounded border border-slate-800">[Quantity]</code>. Case is insensitive, but naming must match.
      </div>
    </div>
  );
}
