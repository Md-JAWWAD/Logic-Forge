/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  BarChart4, 
  LineChart, 
  Settings, 
  Layers, 
  PieChart, 
  TrendingUp, 
  Info,
  Calendar,
  DollarSign
} from 'lucide-react';
import { ColumnDefinition, RowData, EvaluationResult } from '../types/formula';

interface VisualPreviewProps {
  columns: ColumnDefinition[];
  rows: RowData[];
  result?: EvaluationResult;
}

export default function VisualPreview({
  columns,
  rows,
  result
}: VisualPreviewProps) {
  // Chart configs
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [xAxisKey, setXAxisKey] = useState<string>(''); // Column to group/plot on X-axis
  const [aggStrategy, setAggStrategy] = useState<'none' | 'average' | 'sum'>('none');
  const [hoveredData, setHoveredData] = useState<{ label: string; value: number } | null>(null);

  // Auto-select good default axes based on dataset changes
  React.useEffect(() => {
    if (columns.length > 0) {
      // Find first non-number column for X axis (e.g. Date or Category)
      const nonNum = columns.find(c => c.type !== 'number');
      const numCol = columns.find(c => c.type === 'number');

      if (nonNum) {
        setXAxisKey(nonNum.name);
      } else {
        setXAxisKey(columns[0].name);
      }

      // If formula uses column calculation, default to group by category if possible
      if (result?.calculationType === 'column' && nonNum) {
        setAggStrategy('average');
      } else {
        setAggStrategy('none');
      }
    }
  }, [columns, result?.calculationType]);

  // Merge rows with formula calculated values for easy plotting
  const processedData = useMemo(() => {
    if (!result || !result.success) return [];

    const dataset = rows.map((row, idx) => {
      let formulaVal = 0;
      if (result.calculationType === 'column' && result.columnValues) {
        const val = result.columnValues[idx];
        formulaVal = (typeof val === 'number') ? val : parseFloat(String(val)) || 0;
      } else if (result.calculationType === 'measure') {
        const val = result.measureValue;
        formulaVal = (typeof val === 'number') ? val : parseFloat(String(val)) || 0;
      }
      return {
        ...row,
        _formulaVal: formulaVal
      };
    });

    if (aggStrategy === 'none' || !xAxisKey) {
      // Direct raw rows
      return dataset.map((row, idx) => ({
        label: String(row[xAxisKey] || `Row ${idx + 1}`),
        value: row._formulaVal
      }));
    }

    // Aggregate values grouped by xAxisKey category
    const aggregates: Record<string, { sum: number; count: number }> = {};
    dataset.forEach(row => {
      const groupVal = String(row[xAxisKey] || 'Blank');
      const cellNum = row._formulaVal;
      if (!aggregates[groupVal]) {
        aggregates[groupVal] = { sum: 0, count: 0 };
      }
      if (!isNaN(cellNum)) {
        aggregates[groupVal].sum += cellNum;
        aggregates[groupVal].count += 1;
      }
    });

    return Object.keys(aggregates).map(key => {
      const agg = aggregates[key];
      const finalValue = aggStrategy === 'sum' 
        ? agg.sum 
        : (agg.count > 0 ? agg.sum / agg.count : 0);
      
      return {
        label: key,
        value: Math.round(finalValue * 100) / 100
      };
    });

  }, [rows, result, xAxisKey, aggStrategy]);

  // Compute layout bounding dimensions for safe manual SVG rendering
  const chartBounds = useMemo(() => {
    if (processedData.length === 0) return { maxVal: 10, minVal: 0 };
    const values = processedData.map(d => d.value);
    let maxVal = Math.max(...values, 1);
    let minVal = Math.min(...values, 0);

    // Give 15% top margin spacing inside the graph bounds
    const diff = maxVal - minVal;
    maxVal = maxVal + (diff * 0.15);
    minVal = minVal - (diff * 0.05);

    // Keep minVal bounding clean
    if (minVal >= 0) minVal = 0;

    return { maxVal, minVal };
  }, [processedData]);

  const { maxVal, minVal } = chartBounds;

  return (
    <div id="visual-preview-container" className="flex flex-col bg-slate-950 border border-slate-850 rounded-2xl overflow-hidden shadow-2xl">
      {/* Visualizer Header */}
      <div className="p-4 border-b border-slate-850 flex items-center justify-between bg-slate-900/10">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-indigo-500/10 text-indigo-400">
            <BarChart4 className="w-3.5 h-3.5" />
          </span>
          <div>
            <h3 id="preview-title" className="text-[11px] font-bold text-slate-500 uppercase tracking-widest font-sans">
              Trend Visualization Output
            </h3>
            <p className="text-[10px] text-slate-500 font-sans mt-0.5">
              Live trend charting compiled logical evaluation results
            </p>
          </div>
        </div>

        {/* Quick chart toggles */}
        <div className="flex gap-1.5">
          <button
            id="toggle-chart-bar"
            onClick={() => setChartType('bar')}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
              chartType === 'bar' 
                ? 'bg-indigo-600/10 text-indigo-400 border-indigo-500/30' 
                : 'text-slate-500 border-transparent hover:text-slate-300'
            }`}
            title="Bar Chart"
          >
            <BarChart4 className="w-4 h-4" />
          </button>
          <button
            id="toggle-chart-line"
            onClick={() => setChartType('line')}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
              chartType === 'line' 
                ? 'bg-indigo-600/10 text-indigo-400 border-indigo-500/30' 
                : 'text-slate-500 border-transparent hover:text-slate-300'
            }`}
            title="Line Trend"
          >
            <LineChart className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Execution Status Bar */}
      <div className="grid grid-cols-4 gap-2.5 p-4 bg-slate-900/15 border-b border-slate-850 select-none">
        <div className="bg-slate-950/80 border border-slate-850 p-2 rounded-xl text-center">
          <div className="text-[9px] text-slate-500 uppercase font-bold tracking-widest mb-1">Exec Time</div>
          <div className="text-xs sm:text-sm font-bold text-slate-200 font-mono">
            {result ? `${result.elapsedMs}ms` : '0.00ms'}
          </div>
        </div>
        <div className="bg-slate-950/80 border border-slate-850 p-2 rounded-xl text-center">
          <div className="text-[9px] text-slate-500 uppercase font-bold tracking-widest mb-1">Row Count</div>
          <div className="text-xs sm:text-sm font-bold text-slate-200 font-mono">{rows.length}</div>
        </div>
        <div className="bg-slate-950/80 border border-slate-850 p-2 rounded-xl text-center">
          <div className="text-[9px] text-slate-500 uppercase font-bold tracking-widest mb-1">Memory</div>
          <div className="text-xs sm:text-sm font-bold text-slate-200 font-mono">
            {(rows.length * 0.12 + 0.35).toFixed(2)} KB
          </div>
        </div>
        <div className={`bg-slate-950/80 border p-2 rounded-xl text-center transition-all ${
          result 
            ? (result.success ? 'border-emerald-500/30 ring-1 ring-emerald-500/20' : 'border-rose-500/30' )
            : 'border-slate-850'
        }`}>
          <div className={`text-[9px] uppercase font-bold tracking-widest mb-1 ${
            result ? (result.success ? 'text-emerald-500' : 'text-rose-450') : 'text-slate-500'
          }`}>Status</div>
          <div className={`text-xs sm:text-sm font-bold leading-snug ${
            result ? (result.success ? 'text-emerald-400' : 'text-rose-450') : 'text-slate-400'
          }`}>
            {result ? (result.success ? 'Valid' : 'Error') : 'Pending'}
          </div>
        </div>
      </div>

      {/* Visualizer layout: left settings sidebar, right SVG viewport */}
      <div className="flex-1 flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-850 bg-slate-950/10">
        
        {/* Left Control Column */}
        <div className="w-full md:w-52 p-4 flex flex-col gap-4 bg-slate-950/20 text-xs font-sans shrink-0">
          <div>
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-500 tracking-wider mb-2">
              <Settings className="w-3 h-3 text-indigo-400" />
              <span>X-Axis Dimension</span>
            </span>
            <select
              id="select-xaxis-axis"
              value={xAxisKey}
              onChange={(e) => setXAxisKey(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 text-slate-300 rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-indigo-500 transition-colors"
            >
              {columns.map(col => (
                <option key={col.id} value={col.name}>
                  [{col.name}] ({col.type})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-500 tracking-wider mb-2">
              <Layers className="w-3 h-3 text-indigo-400" />
              <span>Grouping / Pivot</span>
            </span>
            <div className="space-y-1.5">
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  id="radio-agg-none"
                  type="radio"
                  name="agg"
                  checked={aggStrategy === 'none'}
                  onChange={() => setAggStrategy('none')}
                  className="text-indigo-600"
                />
                <span>None (Row-by-Row)</span>
              </label>
              <label id="lbl-average" className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  id="radio-agg-average"
                  type="radio"
                  name="agg"
                  checked={aggStrategy === 'average'}
                  onChange={() => setAggStrategy('average')}
                  className="text-indigo-600"
                />
                <span>Average Value of Formula</span>
              </label>
              <label id="lbl-sum" className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  id="radio-agg-sum"
                  type="radio"
                  name="agg"
                  checked={aggStrategy === 'sum'}
                  onChange={() => setAggStrategy('sum')}
                  className="text-indigo-600"
                />
                <span>Sum Value of Formula</span>
              </label>
            </div>
          </div>

          {/* Quick Stats Summary Panel */}
          {result?.success && processedData.length > 0 && (
            <div className="mt-auto border-t border-slate-800 pt-3 bg-slate-950/30 -mx-4 px-4 pb-1">
              <span className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1.5">Active Series Indicators</span>
              <div className="space-y-1.5 font-mono text-[10px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Y Max:</span>
                  <span className="text-emerald-300 font-bold">
                    {Math.max(...processedData.map(d => d.value)).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Y Min:</span>
                  <span className="text-rose-300 font-bold">
                    {Math.min(...processedData.map(d => d.value)).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Chart Canvas Area */}
        <div id="chart-viewport" className="flex-1 p-4 bg-slate-950/10 flex flex-col items-center justify-center relative min-h-60 md:min-h-0">
          
          {/* Validation Feedback Warning Overlays */}
          {!result ? (
            <div id="prompt-execute-chart-helper" className="text-center p-6 text-slate-500 font-sans max-w-sm">
              <Info className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-[11px] leading-relaxed">
                Click <span className="text-indigo-400 font-semibold">"Validate & Execute"</span> in the formula bar above to render a live mock-visualization trend.
              </p>
            </div>
          ) : !result.success ? (
            <div id="prompt-syntax-fail-chart-helper" className="text-center p-6 text-slate-500 font-sans max-w-sm">
              <p className="text-[11px] leading-relaxed text-rose-400">
                Correct the syntax errors in your logical expression to validate evaluation results and build a visualization.
              </p>
            </div>
          ) : processedData.length === 0 ? (
            <div id="prompt-empty-data-chart-helper" className="text-center p-6 text-slate-500 font-sans max-w-sm">
              <p className="text-[11px] leading-relaxed">
                No plotted data coordinates discovered on designated series. Click Add Row to expand dataset.
              </p>
            </div>
          ) : (
            <div className="w-full h-full flex flex-col justify-between">
              
              {/* Manual SVG Rendering Container */}
              <div className="flex-1 min-h-48 w-full relative">
                <svg
                  id="svg-trendline"
                  className="w-full h-full min-h-48"
                  viewBox="0 0 500 200"
                  preserveAspectRatio="none"
                >
                  <defs>
                    {/* Linear color gradients for pristine glow effect */}
                    <linearGradient id="gradient-bar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#4338ca" stopOpacity="0.1" />
                    </linearGradient>
                    <linearGradient id="gradient-line" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity="0.4" />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal grid lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((p, idx) => {
                    const yPos = 15 + p * 160;
                    const scaleVal = maxVal - p * (maxVal - minVal);
                    return (
                      <g key={idx} className="opacity-30">
                        <line
                          x1="40"
                          y1={yPos}
                          x2="490"
                          y2={yPos}
                          stroke="#334155"
                          strokeWidth="0.5"
                          strokeDasharray="4 4"
                        />
                        <text
                          x="32"
                          y={yPos + 3}
                          fill="#94a3b8"
                          fontSize="7"
                          fontFamily="monospace"
                          textAnchor="end"
                        >
                          {scaleVal.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Plotted Series Rendering */}
                  {chartType === 'bar' ? (
                    (() => {
                      const count = processedData.length;
                      const paddingPct = 0.25;
                      const chartWidth = 440; // 40 to 480
                      const barSpaceWidth = chartWidth / count;
                      const barWidth = barSpaceWidth * (1 - paddingPct);

                      return processedData.map((d, idx) => {
                        // Math conversion to SVG pixels
                        const x = 50 + idx * barSpaceWidth;
                        const zeroY = 15 + ((maxVal - 0) / (maxVal - minVal)) * 160;
                        const valY = 15 + ((maxVal - d.value) / (maxVal - minVal)) * 160;

                        const barY = Math.min(zeroY, valY);
                        const barHeight = Math.max(1, Math.abs(zeroY - valY));

                        const isHovered = hoveredData?.label === d.label;

                        return (
                          <g 
                            key={idx}
                            onMouseEnter={() => setHoveredData(d)}
                            onMouseLeave={() => setHoveredData(null)}
                            className="cursor-pointer"
                          >
                            <rect
                              x={x}
                              y={barY}
                              width={barWidth}
                              height={barHeight}
                              fill="url(#gradient-bar)"
                              rx="2"
                              stroke={isHovered ? '#818cf8' : '#4f46e5'}
                              strokeWidth={isHovered ? 1.5 : 0.75}
                              className="transition-all duration-300"
                            />
                            {/* X-axis indicator tags */}
                            <text
                              x={x + barWidth / 2}
                              y="188"
                              fill="#64748b"
                              fontSize="6"
                              fontFamily="sans-serif"
                              textAnchor="middle"
                              transform={`rotate(-12, ${x + barWidth / 2}, 188)`}
                            >
                              {d.label.length > 9 ? d.label.substring(0, 7) + '...' : d.label}
                            </text>
                          </g>
                        );
                      });
                    })()
                  ) : (
                    (() => {
                      const count = processedData.length;
                      const chartWidth = 430;
                      const pts = processedData.map((d, idx) => {
                        const step = count > 1 ? chartWidth / (count - 1) : chartWidth;
                        const x = 50 + idx * step;
                        const y = 15 + ((maxVal - d.value) / (maxVal - minVal)) * 160;
                        return { x, y, data: d };
                      });

                      // Construct SVG polyline segment
                      const linePath = pts.map(p => `${p.x},${p.y}`).join(' ');
                      const areaPath = pts.length > 0
                        ? `${pts[0].x},175 ` + linePath + ` ${pts[pts.length - 1].x},175`
                        : '';

                      return (
                        <g>
                          {/* Shaded Area Under Line */}
                          {areaPath && (
                            <polygon
                              points={areaPath}
                              fill="url(#gradient-line)"
                              className="opacity-50"
                            />
                          )}

                          {/* Connective Line */}
                          <polyline
                            points={linePath}
                            fill="none"
                            stroke="#6366f1"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />

                          {/* Data points */}
                          {pts.map((p, idx) => {
                            const isHovered = hoveredData?.label === p.data.label;
                            return (
                              <circle
                                key={idx}
                                cx={p.x}
                                cy={p.y}
                                r={isHovered ? 4.5 : 2.5}
                                fill={isHovered ? '#818cf8' : '#4f46e5'}
                                stroke="#1e293b"
                                strokeWidth="1"
                                className="cursor-pointer transition-all duration-150"
                                onMouseEnter={() => setHoveredData(p.data)}
                                onMouseLeave={() => setHoveredData(null)}
                              />
                            );
                          })}

                          {/* Trendline grid labels */}
                          {pts.map((p, idx) => (
                            <text
                              key={idx}
                              x={p.x}
                              y="188"
                              fill="#64748b"
                              fontSize="6"
                              fontFamily="sans-serif"
                              textAnchor="middle"
                            >
                              {p.data.label.length > 9 ? p.data.label.substring(0, 7) + '...' : p.data.label}
                            </text>
                          ))}
                        </g>
                      );
                    })()
                  )}
                </svg>

                {/* Floating SVG Tooltip details display */}
                {hoveredData && (
                  <div 
                    id="chart-tooltip"
                    className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg shadow-2xl z-20 text-[10px] font-mono leading-relaxed"
                  >
                    <span className="text-slate-400 font-sans font-bold uppercase tracking-wider block text-[8px] mb-0.5">Plotted Coordinate</span>
                    <div className="flex gap-2">
                      <span className="text-indigo-400 font-semibold">{hoveredData.label}:</span>
                      <span className="text-emerald-300 font-bold">{hoveredData.value.toFixed(3)}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Plotted description summary */}
              <div className="px-1 text-[9px] text-slate-500 font-sans flex justify-between items-center bg-slate-900/20 p-2 border border-slate-850/60 rounded-lg">
                <span className="flex items-center gap-1">
                  <TrendingUp className="w-3 h-3 text-emerald-400" />
                  <span>X axis maps: <strong className="text-slate-400 font-mono">[{xAxisKey}]</strong> ({aggStrategy === 'none' ? 'Row values' : `Grouped ${aggStrategy}`})</span>
                </span>
                <span>Values mapped in linear chart space</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
