/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Database, 
  RotateCcw, 
  FileSpreadsheet, 
  LayoutDashboard, 
  Play, 
  Check, 
  Zap, 
  Download, 
  Upload,
  RefreshCw,
  HelpCircle,
  Copy
} from 'lucide-react';

import { DATA_TEMPLATES } from './lib/templates';
import { runCalculation } from './lib/parser';
import { ColumnDefinition, RowData, EvaluationResult } from './types/formula';

import FormulaEditor from './components/FormulaEditor';
import DataGrid from './components/DataGrid';
import VisualPreview from './components/VisualPreview';
import FormulaHelper from './components/FormulaHelper';

export default function App() {
  // Preset selector
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(DATA_TEMPLATES[0].id);

  // Active workspace datasets
  const [columns, setColumns] = useState<ColumnDefinition[]>([]);
  const [rows, setRows] = useState<RowData[]>([]);
  const [formula, setFormula] = useState<string>('');
  const [calculationType, setCalculationType] = useState<'column' | 'measure'>('column');
  
  // Compiled results state
  const [result, setResult] = useState<EvaluationResult | undefined>(undefined);

  // Raw copy-paste importer state
  const [showImporter, setShowImporter] = useState(false);
  const [pastedData, setPastedData] = useState('');
  const [importError, setImportError] = useState('');

  // Clipboard copies
  const [exported, setExported] = useState(false);

  // Populate workspace whenever template is loaded/changed
  useEffect(() => {
    const template = DATA_TEMPLATES.find(t => t.id === selectedTemplateId);
    if (template) {
      setColumns(template.columns);
      setRows(template.rows);
      setFormula(template.defaultFormula);
      setCalculationType(template.defaultCalculationType);
      
      // Auto-run first expression compilation immediately on load!
      const initialCalc = runCalculation(
        template.defaultFormula,
        template.rows,
        template.defaultCalculationType
      );
      setResult(initialCalc);
    }
  }, [selectedTemplateId]);

  // Execute formula evaluation on the active dataset
  const handleCompileAndExecute = () => {
    const calcResult = runCalculation(formula, rows, calculationType);
    setResult(calcResult);
  };

  const handleResetTemplate = () => {
    const template = DATA_TEMPLATES.find(t => t.id === selectedTemplateId);
    if (template) {
      setColumns([...template.columns]);
      setRows([...template.rows]);
      setFormula(template.defaultFormula);
      setCalculationType(template.defaultCalculationType);
      const initialCalc = runCalculation(
        template.defaultFormula,
        template.rows,
        template.defaultCalculationType
      );
      setResult(initialCalc);
      setImportError('');
    }
  };

  // Grid updates (when user edits cells, adds columns/rows)
  const handleUpdateGrid = (updatedColumns: ColumnDefinition[], updatedRows: RowData[]) => {
    setColumns(updatedColumns);
    setRows(updatedRows);
    
    // Automatically re-compute calculations on structural grid updates
    const calcResult = runCalculation(formula, updatedRows, calculationType);
    setResult(calcResult);
  };

  // Clipboard raw data export
  const handleCopyToClipboard = () => {
    try {
      const headerLine = columns.map(c => c.name).join('\t');
      const dataLines = rows.map(r => columns.map(c => String(r[c.name] ?? '')).join('\t'));
      
      let computedResultContent = '';
      if (calculationType === 'column' && result?.success && result.columnValues) {
        computedResultContent = '\nFormulaOutput\n' + result.columnValues.join('\n');
      }

      const fullOutput = headerLine + '\n' + dataLines.join('\n') + computedResultContent;
      navigator.clipboard.writeText(fullOutput);
      setExported(true);
      setTimeout(() => setExported(false), 1800);
    } catch (err) {
      console.error('Failed to export to clipboard', err);
    }
  };

  // Excel paste TSV snippet importer logic
  const handleImportSnippets = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pastedData.trim()) {
      setImportError('Please paste tab-separated grid data first');
      return;
    }

    try {
      const lines = pastedData.trim().split('\n');
      if (lines.length < 2) {
        setImportError('TSV paste requires at least a header row and one details data row');
        return;
      }

      // Read TSV header names
      const headers = lines[0].split('\t').map(h => h.trim().replace(/[^a-zA-Z0-9_ ]/g, ''));
      if (headers.some(h => !h)) {
        setImportError('Header names cannot be blank or contain illegal characters');
        return;
      }

      // Deduplicate header names
      const colDefs: ColumnDefinition[] = headers.map((header, idx) => {
        const id = header.toLowerCase().replace(/\s+/g, '_') + `_${idx}`;
        return {
          id,
          name: header,
          type: 'string' // Default to string, next we check if all values are numerical to map correctly!
        };
      });

      // Parse data rows
      const parsedRows: RowData[] = [];
      const colValueLists: Record<string, string[]> = {};
      headers.forEach(h => { colValueLists[h] = []; });

      for (let i = 1; i < lines.length; i++) {
        const cells = lines[i].split('\t');
        const rowObj: RowData = {};
        
        headers.forEach((header, colIdx) => {
          const rawCell = cells[colIdx] !== undefined ? cells[colIdx].trim() : '';
          rowObj[header] = rawCell;
          colValueLists[header].push(rawCell);
        });

        parsedRows.push(rowObj);
      }

      // Infer correct column typing based on values
      colDefs.forEach(col => {
        const vals = colValueLists[col.name];
        // If all rows can be parsed into float decimals, mark type as 'number'
        const allNumeric = vals.every(v => v === '' || !isNaN(parseFloat(v)));
        const allDates = !allNumeric && vals.every(v => v === '' || !isNaN(Date.parse(v)));

        if (allNumeric) {
          col.type = 'number';
          parsedRows.forEach(row => {
            const raw = String(row[col.name]);
            row[col.name] = raw === '' ? 0 : parseFloat(raw);
          });
        } else if (allDates) {
          col.type = 'date';
        }
      });

      // Commit custom dataset to active workspace!
      setColumns(colDefs);
      setRows(parsedRows);
      setFormula(`[${colDefs[0].name}]`); // reset formula to evaluate first column as preview
      setCalculationType('column');
      setResult(undefined);

      setShowImporter(false);
      setPastedData('');
      setImportError('');
    } catch (err: any) {
      setImportError(err?.message || 'Formatting parsing error. Verify Excel alignment.');
    }
  };

  return (
    <div id="applet-dashboard-root" className="min-h-screen bg-slate-950 text-slate-300 flex flex-col antialiased">
      
      {/* Top Navigation Frame Header */}
      <header className="h-16 border-b border-slate-800 bg-slate-900/40 px-6 flex items-center justify-between shrink-0 sticky top-0 z-50 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center font-bold text-white shadow-[0_0_15px_rgba(79,70,229,0.4)]">L</div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-slate-100 flex items-center gap-2">
              <span>LogicForge</span>
              <span className="text-[10px] text-slate-500 font-normal">v2.4.1</span>
            </h1>
            <p className="text-[10px] text-slate-500 hidden sm:block">
              Isolated Client Sandbox & Logical Expression Compiler
            </p>
          </div>
          
          <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
            <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
            <span className="text-[10px] font-medium text-emerald-400 uppercase tracking-wider">Isolated Environment Active</span>
          </div>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-2.5">
          {/* Preset dataset dropdown switcher */}
          <div className="flex items-center gap-2 bg-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-500 font-sans">Template:</span>
            <select
              id="select-template"
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="bg-transparent border-0 ring-0 text-xs font-semibold font-sans text-slate-200 focus:outline-none cursor-pointer"
            >
              {DATA_TEMPLATES.map(t => (
                <option key={t.id} value={t.id} className="bg-slate-900 text-slate-200">
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* Reset button snippet */}
          <button
            id="btn-restore-dataset"
            onClick={handleResetTemplate}
            title="Reset preset raw data and equation values"
            className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 transition-colors text-slate-400 hover:text-slate-200 rounded-xl shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Importer tab toggler */}
          <button
            id="btn-import-box-trigger"
            onClick={() => setShowImporter(!showImporter)}
            className={`flex items-center gap-1.5 px-3 py-1.5 border rounded-xl text-xs font-semibold font-sans transition-all cursor-pointer ${
              showImporter 
                ? 'bg-indigo-600/15 border-indigo-500/30 text-indigo-300' 
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 hover:border-slate-700'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Pasted Importer</span>
          </button>

          {/* Export copy table */}
          <button
            id="btn-export-records"
            onClick={handleCopyToClipboard}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 transition-colors text-slate-300 rounded-xl text-xs font-semibold font-sans cursor-pointer"
          >
            {exported ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export TSV</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main dashboard splits */}
      <main className="flex-1 flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x divide-slate-900 max-w-7xl w-full mx-auto p-4 md:p-6 gap-6 overflow-hidden">
        
        {/* Left Side: Formula Editor & Data Sheets Grid */}
        <div className="flex-1 flex flex-col gap-4 overflow-y-auto">
          {/* Real-time custom Excel / TSV pasted data importer panel drawer */}
          {showImporter && (
            <div id="importer-drawer" className="p-4 bg-slate-900 border border-indigo-500/30 rounded-xl space-y-3 animate-fade-in shadow-xl">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
                  <span className="text-xs font-bold text-slate-100 uppercase tracking-widest font-sans">
                    Excel Column Pasting Importer
                  </span>
                </div>
                <button 
                  id="btn-close-importer"
                  onClick={() => setShowImporter(false)}
                  className="text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleImportSnippets} className="space-y-3">
                <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                  Copy any grid/variables table directly from Microsoft Excel or Google Sheets and paste them in the text box below. The validator translates headers and automatically determines numerical/text types.
                </p>
                <textarea
                  id="tsv-importer-textarea"
                  rows={4}
                  value={pastedData}
                  onChange={(e) => setPastedData(e.target.value)}
                  placeholder="OrderDate	Product	Sales&#10;2026-05-01	UltraBook	1200&#10;2026-05-02	SmartPhone	850"
                  className="w-full font-mono text-[11px] p-3 bg-slate-950 border border-slate-800 rounded-lg text-slate-300 focus:outline-none focus:border-indigo-500 placeholder-slate-700"
                />

                <div className="flex justify-between items-center">
                  <button
                    id="btn-submit-import"
                    type="submit"
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 transition-colors text-white text-xs font-semibold font-sans rounded-lg cursor-pointer"
                  >
                    Generate Custom Dataset
                  </button>
                  {importError && (
                    <span id="tsv-import-error" className="text-[10px] text-rose-400 font-mono">
                      {importError}
                    </span>
                  )}
                </div>
              </form>
            </div>
          )}

          {/* Formula bar interface */}
          <FormulaEditor
            formula={formula}
            columns={columns}
            result={result}
            calculationType={calculationType}
            onChangeFormula={setFormula}
            onChangeCalculationType={setCalculationType}
            onExecute={handleCompileAndExecute}
          />

          {/* Spreadsheet table edit matrix */}
          <DataGrid
            columns={columns}
            rows={rows}
            calculatedValues={result?.success ? result.columnValues : undefined}
            calculatedError={!result?.success ? result?.error : undefined}
            calculationType={calculationType}
            onUpdateGrid={handleUpdateGrid}
          />
        </div>

        {/* Right Side: Visualizing charts & Formula Docs helpers */}
        <div className="w-full lg:w-[410px] shrink-0 flex flex-col gap-4 overflow-y-auto">
          
          {/* Dynamic Render Visualization */}
          <VisualPreview
            columns={columns}
            rows={rows}
            result={result}
          />

          {/* Documentation Glossary Help Reference Card */}
          <FormulaHelper
            onCopyExample={(ex) => setFormula(ex)}
          />

        </div>

      </main>

      {/* Bottom Bar Info */}
      <footer className="h-8 bg-indigo-600 shrink-0 flex items-center px-6 justify-between text-[10px] font-semibold text-white tracking-wider">
        <div className="flex gap-4">
          <span>ENGINE: CLIENT-JS-RT-1.0</span>
          <span>CONTEXT: LOCALHOST</span>
        </div>
        <div className="flex gap-4 uppercase font-sans">
          <span>Safety Isolation: 100%</span>
          <span>Cloud Sync: Disabled</span>
        </div>
      </footer>

    </div>
  );
}
