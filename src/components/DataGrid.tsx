/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Plus, 
  Trash2, 
  Edit3, 
  Check, 
  Type, 
  Hash, 
  Calendar, 
  AlertTriangle,
  FlameKindling,
  HelpCircle,
  TrendingUp,
  X,
  Copy
} from 'lucide-react';
import { ColumnDefinition, RowData, DataType } from '../types/formula';

interface DataGridProps {
  columns: ColumnDefinition[];
  rows: RowData[];
  calculatedValues?: (string | number | boolean | null)[];
  calculatedError?: string;
  calculationType: 'column' | 'measure';
  onUpdateGrid: (columns: ColumnDefinition[], rows: RowData[]) => void;
}

export default function DataGrid({
  columns,
  rows,
  calculatedValues,
  calculatedError,
  calculationType,
  onUpdateGrid
}: DataGridProps) {
  const [editingCell, setEditingCell] = useState<{ rowIndex: number; colName: string } | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  
  // Custom column add state
  const [showAddCol, setShowAddCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState<DataType>('string');
  const [newColError, setNewColError] = useState('');

  // Clipboard copy state and handler
  const [copied, setCopied] = useState(false);

  const handleCopyToSpreadsheet = () => {
    try {
      const headers = columns.map(c => c.name);
      if (calculationType === 'column' && calculatedValues) {
        headers.push('Formula Output');
      }
      const headerLine = headers.join('\t');

      const dataLines = rows.map((row, i) => {
        const rowCells = columns.map(c => {
          const val = row[c.name];
          return val === null || val === undefined ? '' : String(val);
        });
        if (calculationType === 'column' && calculatedValues) {
          const outVal = calculatedValues[i];
          rowCells.push(outVal === null || outVal === undefined ? '' : String(outVal));
        }
        return rowCells.join('\t');
      });

      let fullOutput = headerLine + '\n' + dataLines.join('\n');

      if (calculationType === 'measure' && calculatedValues && calculatedValues.length > 0) {
        const measureVal = calculatedValues[0];
        fullOutput += `\n\nMeasure Summary Metric\t${measureVal !== null && measureVal !== undefined ? measureVal : ''}`;
      }

      navigator.clipboard.writeText(fullOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy spreadsheet contents to clipboard', err);
    }
  };

  // Cell editing
  const startEditing = (rowIndex: number, colName: string, currentValue: any) => {
    setEditingCell({ rowIndex, colName });
    setEditValue(currentValue === null || currentValue === undefined ? '' : String(currentValue));
  };

  const saveCell = () => {
    if (!editingCell) return;
    const { rowIndex, colName } = editingCell;
    const colDef = columns.find(c => c.name === colName);
    
    let parsedValue: string | number | boolean | null = editValue;
    if (colDef) {
      if (colDef.type === 'number') {
        const num = parseFloat(editValue);
        parsedValue = isNaN(num) ? 0 : num;
      } else if (colDef.type === 'boolean') {
        parsedValue = editValue.toLowerCase() === 'true' || editValue === '1';
      }
    }

    const updatedRows = [...rows];
    updatedRows[rowIndex] = {
      ...updatedRows[rowIndex],
      [colName]: parsedValue
    };

    onUpdateGrid(columns, updatedRows);
    setEditingCell(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      saveCell();
    } else if (e.key === 'Escape') {
      setEditingCell(null);
    }
  };

  // Add column
  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    const sanitizedName = newColName.trim().replace(/[^a-zA-Z0-9_ ]/g, '');
    if (!sanitizedName) {
      setNewColError('Column name can only contain letters, numbers, and spaces');
      return;
    }

    if (columns.some(col => col.name.toLowerCase() === sanitizedName.toLowerCase())) {
      setNewColError('A column with that name already exists');
      return;
    }

    const newColId = sanitizedName.toLowerCase().replace(/\s+/g, '_');
    const newColumn: ColumnDefinition = {
      id: newColId,
      name: sanitizedName,
      type: newColType
    };

    const updatedColumns = [...columns, newColumn];
    // Populate rows with empty default values
    const updatedRows = rows.map(row => ({
      ...row,
      [sanitizedName]: newColType === 'number' ? 0 : ''
    }));

    onUpdateGrid(updatedColumns, updatedRows);
    setNewColName('');
    setShowAddCol(false);
    setNewColError('');
  };

  // Delete column
  const handleDeleteColumn = (colName: string) => {
    if (columns.length <= 1) return; // Must keep at least one column
    const updatedColumns = columns.filter(c => c.name !== colName);
    const updatedRows = rows.map(row => {
      const copy = { ...row };
      delete copy[colName];
      return copy;
    });
    onUpdateGrid(updatedColumns, updatedRows);
  };

  // Add Row
  const handleAddRow = () => {
    const newRow: RowData = {};
    columns.forEach(col => {
      newRow[col.name] = col.type === 'number' ? 0 : '';
    });
    onUpdateGrid(columns, [...rows, newRow]);
  };

  // Delete Row
  const handleDeleteRow = (index: number) => {
    if (rows.length <= 1) return; // Maintain at least 1 row
    const updatedRows = rows.filter((_, idx) => idx !== index);
    onUpdateGrid(columns, updatedRows);
  };

  const getColIcon = (type: DataType) => {
    switch (type) {
      case 'number': return <Hash className="w-3 h-3 text-emerald-400" />;
      case 'date': return <Calendar className="w-3 h-3 text-cyan-400" />;
      case 'boolean': return <Check className="w-3 h-3 text-orange-400" />;
      default: return <Type className="w-3 h-3 text-indigo-400" />;
    }
  };

  return (
    <div id="data-grid-container" className="flex flex-col bg-slate-950 border border-slate-850 rounded-2xl overflow-hidden shadow-2xl">
      {/* Table Action Bar */}
      <div className="p-4 border-b border-slate-850 flex items-center justify-between bg-slate-900/10">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-indigo-500/10 text-indigo-400">
            <TrendingUp className="w-3.5 h-3.5" />
          </span>
          <div>
            <h3 id="table-title" className="text-[11px] font-bold text-slate-500 uppercase tracking-widest font-sans">
              Source Data Snippet
            </h3>
            <p className="text-[10px] text-slate-500 font-sans mt-0.5">
              Double-click any cell below to edit raw data instantly
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Copy to Spreadsheet Button */}
          <button
            id="btn-copy-spreadsheet"
            onClick={handleCopyToSpreadsheet}
            title="Copy entire table including live formula column outputs directly to Excel or Google Sheets"
            className={`flex items-center gap-1.5 px-3 py-1.5 border transition-all text-xs font-sans font-semibold rounded-xl cursor-pointer ${
              copied 
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-450 shadow-[0_0_15px_rgba(16,185,129,0.15)] bg-slate-900' 
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 hover:border-slate-700 text-slate-300'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-450" />
                <span>Copied grid!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-indigo-400" />
                <span>Copy for Spreadsheet</span>
              </>
            )}
          </button>

          {/* Add Column Button / Form Trigger */}
          <button
            id="btn-trigger-add-col"
            onClick={() => setShowAddCol(!showAddCol)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 transition-colors text-slate-300 rounded-xl text-xs font-sans font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-indigo-400" />
            <span>Add Column</span>
          </button>

          {/* Add Row Button */}
          <button
            id="btn-add-row"
            onClick={handleAddRow}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 hover:scale-[1.01] active:scale-[0.99] transition-all text-white rounded-xl text-xs font-sans font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row</span>
          </button>
        </div>
      </div>

      {/* Adding column modal/drawer inside card */}
      {showAddCol && (
        <form 
          onSubmit={handleAddColumn} 
          id="form-add-column"
          className="p-3 bg-slate-950/90 border-b border-slate-800 flex flex-wrap items-center gap-3 animate-fade-in"
        >
          <div className="flex flex-col gap-1">
            <label className="text-[10px] uppercase font-semibold tracking-wider text-slate-400">Column Name</label>
            <input
              id="input-new-col-name"
              type="text"
              placeholder="e.g. SalesTax"
              value={newColName}
              onChange={(e) => {
                setNewColName(e.target.value);
                setNewColError('');
              }}
              required
              className="bg-slate-900 border border-slate-800 px-2.5 py-1 text-xs rounded text-slate-200 focus:outline-none focus:border-indigo-500 font-sans"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] uppercase font-semibold tracking-wider text-slate-400">Data Type</label>
            <select
              id="select-new-col-type"
              value={newColType}
              onChange={(e) => setNewColType(e.target.value as DataType)}
              className="bg-slate-900 border border-slate-800 px-2 py-1 text-xs rounded text-slate-200 focus:outline-none focus:border-indigo-500 font-sans"
            >
              <option value="string">Text (string)</option>
              <option value="number">Numeric (number)</option>
              <option value="date">Date</option>
              <option value="boolean">Logical (bool)</option>
            </select>
          </div>

          <div className="flex items-end h-full gap-2 pt-4">
            <button
              id="btn-submit-add-col"
              type="submit"
              className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 rounded text-xs font-semibold text-white font-sans cursor-pointer"
            >
              Confirm
            </button>
            <button
              id="btn-cancel-add-col"
              type="button"
              onClick={() => setShowAddCol(false)}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded text-xs font-semibold text-slate-400 font-sans cursor-pointer"
            >
              Cancel
            </button>
          </div>

          {newColError && (
            <div id="new-col-error" className="w-full text-[10px] text-rose-400 pl-1 font-sans">
              {newColError}
            </div>
          )}
        </form>
      )}

      {/* Grid Table Workspace */}
      <div className="flex-1 overflow-auto custom-scrollbar bg-slate-900/10">
        <table id="data-table" className="w-full border-collapse text-left text-xs text-slate-300 font-sans">
          <thead>
            <tr className="bg-slate-900/70 text-slate-400 border-b border-slate-805 select-none font-bold">
              <th className="w-10 px-3 py-2 text-center text-[10px] font-bold text-slate-500 border-r border-slate-850 bg-slate-900/40">
                #
              </th>
              {columns.map(col => (
                <th 
                  key={col.id} 
                  id={`head-${col.id}`}
                  className="px-4 py-2.5 font-bold tracking-wide border-r border-slate-850 bg-slate-900/20 relative group"
                >
                  <div className="flex items-center gap-1.5">
                    {getColIcon(col.type)}
                    <span className="text-slate-100 font-mono text-[11px]">[{col.name}]</span>
                  </div>
                  {columns.length > 1 && (
                    <button
                      id={`btn-del-col-${col.id}`}
                      onClick={() => handleDeleteColumn(col.name)}
                      tabIndex={-1}
                      title={`Delete variable [${col.name}]`}
                      className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-slate-600 hover:text-rose-400 rounded hover:bg-slate-900 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3" />
                    </button>
                  )}
                </th>
              ))}
              
              {/* LIVE FORMULA EVALUATION COLUMN HIGHLIGHT */}
              {calculationType === 'column' && (
                <th id="head-formula-output" className="px-4 py-2.5 bg-indigo-500/10 border-l border-indigo-500 font-bold tracking-widest text-indigo-400">
                  <div className="flex items-center gap-1.5">
                    <FlameKindling className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                    <span className="font-sans uppercase text-[10px] tracking-wider text-indigo-400 font-bold">Formula Output</span>
                  </div>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => (
              <tr 
                key={rIdx} 
                className="border-b border-slate-850 hover:bg-slate-850/50 transition-colors"
              >
                {/* Row Number & Action */}
                <td className="px-3 py-2 text-center bg-slate-950/20 text-slate-500 border-r border-slate-850 relative group">
                  <span className="group-hover:opacity-0 transition-opacity font-mono text-[10px] font-medium block">
                    {rIdx + 1}
                  </span>
                  {rows.length > 1 && (
                    <button
                      id={`btn-del-row-${rIdx}`}
                      onClick={() => handleDeleteRow(rIdx)}
                      title="Delete row"
                      className="absolute inset-0 m-auto w-5 h-5 flex items-center justify-center p-0.5 text-slate-600 hover:text-rose-400 rounded hover:bg-slate-800 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </td>

                {/* Cells */}
                {columns.map(col => {
                  const val = row[col.name];
                  const isEditing = editingCell?.rowIndex === rIdx && editingCell?.colName === col.name;

                  return (
                    <td 
                      key={col.id} 
                      id={`cell-${rIdx}-${col.id}`}
                      onDoubleClick={() => startEditing(rIdx, col.name, val)}
                      className={`px-4 py-2 border-r border-slate-850 ${
                        col.type === 'number' ? 'text-right font-mono text-[11px]' : 'text-left'
                      } cursor-pointer hover:bg-slate-800/30 group relative transition-colors`}
                    >
                      {isEditing ? (
                        <input
                          id={`input-cell-${rIdx}-${col.id}`}
                          type="text"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onBlur={saveCell}
                          onKeyDown={handleKeyDown}
                          autoFocus
                          className="w-full text-xs font-sans px-1.5 py-0.5 bg-slate-950 text-white border border-indigo-500 rounded focus:outline-none"
                        />
                      ) : (
                        <span className={val === null || val === undefined || val === '' ? 'text-slate-600 italic text-[11px]' : 'text-slate-300'}>
                          {val === null || val === undefined || val === '' ? 'BLANK' : String(val)}
                        </span>
                      )}
                      
                      {/* Quiet Edit Icon Accent */}
                      <span className="absolute right-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-50 text-slate-500 pointer-events-none transition-opacity">
                        <Edit3 className="w-3 h-3" />
                      </span>
                    </td>
                  );
                })}

                {/* Computed Result Column cell */}
                {calculationType === 'column' && (
                  <td className="px-4 py-2 bg-indigo-950/20 border-l-2 border-indigo-500 font-mono text-[11px] font-bold text-slate-100 bg-slate-950/10">
                    {calculatedError ? (
                      <span className="flex items-center gap-1 text-rose-400 font-sans text-[10px]">
                        <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />
                        <span>Error</span>
                      </span>
                    ) : calculatedValues && calculatedValues[rIdx] !== undefined ? (
                      (() => {
                        const cellVal = calculatedValues[rIdx];
                        if (cellVal === '#DIV/0!' || cellVal === '#NUM!' || (typeof cellVal === 'string' && cellVal.startsWith('#'))) {
                          return <span className="text-amber-400 bg-amber-500/10 px-1 py-0.5 rounded text-[10px]">{String(cellVal)}</span>;
                        }
                        if (typeof cellVal === 'boolean') {
                          return (
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-bold ${cellVal ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700/20 text-slate-400'}`}>
                              {cellVal ? 'TRUE' : 'FALSE'}
                            </span>
                          );
                        }
                        if (typeof cellVal === 'number') {
                          return <span className="text-indigo-200">{Number.isInteger(cellVal) ? cellVal : cellVal.toFixed(3)}</span>;
                        }
                        return <span className="text-slate-300">{String(cellVal)}</span>;
                      })()
                    ) : (
                      <span className="text-slate-500 italic font-normal">Pending</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Grid Summary Info */}
      <div className="p-3 border-t border-slate-850 bg-slate-900/10 flex flex-wrap justify-between items-center text-[10px] text-slate-400">
        <div>
          Total Dataset Grid: <span className="text-slate-100 font-bold font-mono">{rows.length} rows</span> × <span className="text-slate-100 font-semibold font-mono">{columns.length} columns</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            <span>Numeric</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
            <span>Text</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
            <span>Date</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
            <span>Logic</span>
          </span>
        </div>
      </div>
    </div>
  );
}
