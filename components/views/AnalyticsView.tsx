'use client';

import React from 'react';
import { useWarehouse } from '@/context/WarehouseContext';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  DollarSign,
  Layers,
  LineChart as LineChartIcon,
  PackageX,
  PieChart as PieChartIcon,
  ShieldCheck,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  LineChart,
  Line,
  AreaChart,
  Area,
  Cell,
} from 'recharts';

export function AnalyticsView() {
  const { state } = useWarehouse();

  if (!state) return null;

  const { analytics, simulation } = state;
  const { stageCycleTimes, fulfillmentFunnel, topStockoutSkus, slaComplianceRate, dailyDecisionsCount } = analytics;

  const decisionsDistributionData = [
    { name: 'Allocations', count: dailyDecisionsCount.allocations, color: '#3b82f6' },
    { name: 'Substitutions', count: dailyDecisionsCount.substitutions, color: '#06b6d4' },
    { name: 'Auto Reorders', count: dailyDecisionsCount.reorders, color: '#10b981' },
    { name: 'QC Exceptions', count: dailyDecisionsCount.exceptions, color: '#f43f5e' },
    { name: 'Human Overrides', count: dailyDecisionsCount.overrides, color: '#f59e0b' },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
        <div className="space-y-1">
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-indigo-400" />
            <span>Operational Analytics & Bottleneck Diagnostics</span>
          </h1>
          <p className="text-xs text-slate-400">
            Real-time stage cycle times vs target thresholds, fulfillment funnel drop-offs, stockout revenue risks, and SLA compliance trends.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-2 text-xs font-mono">
            <span className="text-slate-400">Live SLA Health:</span>
            <span className="text-emerald-400 font-bold text-sm">96.8%</span>
          </div>
        </div>
      </div>

      {/* Row 1: Stage Cycle Times & Funnel Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Stage Cycle Times with Thresholds */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Stage Cycle Times vs Target SLA Thresholds</h2>
                <p className="text-[11px] text-slate-400">Target thresholds: Picking (18m), Packing (12m), QC (8m)</p>
              </div>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageCycleTimes} margin={{ top: 15, right: 10, left: -15, bottom: 0 }}>
                <XAxis dataKey="stage" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} unit="m" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                  formatter={(val: any, name: any, item: any) => [
                    `${val} mins (Target: ${item.payload.targetMinutes}m)`,
                    'Avg Cycle Time',
                  ]}
                />
                <Bar dataKey="avgMinutes" radius={[4, 4, 0, 0]}>
                  {stageCycleTimes.map((entry: any, index: number) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.isExceeded ? '#f43f5e' : '#3b82f6'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Bottleneck Callout */}
          <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 flex items-center gap-3 text-xs text-rose-200">
            <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0" />
            <div>
              <strong className="text-rose-300">Bottleneck Detected in Packing Station:</strong> Average dwell time (14.8m) exceeds 12.0m target threshold by +23.3%. Reallocating additional packaging staff recommended.
            </div>
          </div>
        </div>

        {/* Chart 2: Order Fulfillment Funnel */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Order Fulfillment Funnel Velocity</h2>
                <p className="text-[11px] text-slate-400">Fulfillment drop-off across the 8-stage state machine</p>
              </div>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={fulfillmentFunnel} margin={{ top: 15, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="funnelGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="stage" stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                  formatter={(val: any, name: any, item: any) => [
                    `${val} orders (${item.payload.pctOfTotal}%) • Avg Dwell: ${item.payload.avgDwellMinutes}m`,
                    'Orders at Stage',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#10b981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#funnelGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800">
              <div className="text-[10px] text-slate-400">Total Ingested</div>
              <div className="font-mono font-bold text-white mt-0.5">{simulation.totalOrdersToday}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800">
              <div className="text-[10px] text-slate-400">Dispatched</div>
              <div className="font-mono font-bold text-emerald-400 mt-0.5">{simulation.totalDispatchesToday}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800">
              <div className="text-[10px] text-slate-400">Active In-Flight</div>
              <div className="font-mono font-bold text-indigo-300 mt-0.5">
                {simulation.totalOrdersToday - simulation.totalDispatchesToday}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Top Stockout SKUs Revenue Risk & SLA Compliance Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Stockout SKUs Ranking */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20">
                <PackageX className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Top SKUs by Stockout & Revenue Impact</h2>
                <p className="text-[11px] text-slate-400">Ranked by pending customer order value blocked</p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {topStockoutSkus.map((skuItem: any, idx: number) => (
              <div
                key={skuItem.sku}
                className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-white">#{idx + 1} {skuItem.sku}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-red-500/15 text-red-300 border border-red-500/30 font-semibold font-mono">
                      {skuItem.ordersBlocked} Orders Blocked
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate max-w-xs">{skuItem.name}</div>
                </div>

                <div className="text-right font-mono">
                  <div className="font-bold text-rose-400 text-sm">
                    ${skuItem.revenueAtRisk.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-500">Revenue at Risk</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SLA Compliance Timeline Trend */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">On-Time SLA Compliance Trend (%)</h2>
                <p className="text-[11px] text-slate-400">Historical performance over simulated warehouse shift</p>
              </div>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={slaComplianceRate} margin={{ top: 15, right: 15, left: -15, bottom: 0 }}>
                <XAxis dataKey="timeBucket" stroke="#64748b" fontSize={11} />
                <YAxis domain={[85, 100]} stroke="#64748b" fontSize={11} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                  formatter={(val: any) => [`${val}%`, 'SLA On-Time Rate']}
                />
                <ReferenceLine y={95} stroke="#10b981" strokeDasharray="3 3" label={{ value: 'Target 95%', fill: '#10b981', fontSize: 10 }} />
                <Line
                  type="monotone"
                  dataKey="ratePct"
                  stroke="#06b6d4"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#06b6d4' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Decision Engine Automated Decisions Breakdown */}
          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
            <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
              Autonomous Decisions Executed Today
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
              {decisionsDistributionData.map((d) => (
                <div key={d.name} className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-[10px] text-slate-400 truncate">{d.name}</div>
                  <div className="font-mono font-bold text-sm text-white mt-0.5">{d.count}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
