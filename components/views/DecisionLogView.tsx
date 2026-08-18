'use client';

import React, { useState } from 'react';
import { useWarehouse } from '@/context/WarehouseContext';
import { EventLog, Order } from '@/lib/types/warehouse';
import { OrderTimelineDrawer } from '../modals/OrderTimelineDrawer';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Code2,
  ExternalLink,
  Filter,
  Info,
  Package,
  Search,
  Sparkles,
  User,
} from 'lucide-react';

export function DecisionLogView() {
  const { state } = useWarehouse();
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [inspectOrderId, setInspectOrderId] = useState<string | null>(null);

  if (!state) return null;

  const { eventLogs, orders } = state;

  const filteredLogs = eventLogs.filter((log: EventLog) => {
    const matchesSearch =
      log.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.decisionReason.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (log.orderId && log.orderId.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (log.sku && log.sku.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesType = typeFilter === 'ALL' || log.type === typeFilter;
    const matchesSeverity = severityFilter === 'ALL' || log.severity === severityFilter;

    return matchesSearch && matchesType && matchesSeverity;
  });

  const selectedOrder = inspectOrderId ? orders.find((o: Order) => o.id === inspectOrderId) : null;

  const severityBadgeColors: Record<string, string> = {
    critical: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    warning: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    success: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    info: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
        <div className="space-y-1">
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-indigo-400" />
            <span>Decision Support & Explainability Audit Trail</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-mono">
              {filteredLogs.length} Decisions Logged
            </span>
          </h1>
          <p className="text-xs text-slate-400">
            Immutable chronological record of WHY each algorithmic allocation, priority escalation, substitution, and exception was executed.
          </p>
        </div>
      </div>

      {/* Filter Controls Bar */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        {/* Search */}
        <div className="relative min-w-[240px] flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by decision keyword, SKU, or Order #..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Type Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 font-medium">Category:</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Categories</option>
            <option value="PRIORITY_EVALUATION">Priority Evaluation</option>
            <option value="SCARCITY_CONFLICT">Scarcity Conflict</option>
            <option value="ALLOCATION_DECISION">Allocation Decision</option>
            <option value="STARVATION_ESCALATION">Starvation Escalation</option>
            <option value="SUBSTITUTION_TRIGGER">Substitution Trigger</option>
            <option value="HUMAN_OVERRIDE">Human Override</option>
            <option value="REORDER_TRIGGER">Reorder Trigger</option>
            <option value="DAMAGED_ITEM_EXCEPTION">Damaged Item Exception</option>
            <option value="CASCADING_IMPACT">Cascading Impact</option>
            <option value="STAGE_TRANSITION">Stage Transition</option>
            <option value="CONGESTION_ALERT">Congestion Alert</option>
            <option value="DISPATCH_COMPLETED">Dispatch Completed</option>
          </select>
        </div>

        {/* Severity Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 font-medium">Severity:</span>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Severities</option>
            <option value="critical">Critical</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
            <option value="success">Success</option>
          </select>
        </div>
      </div>

      {/* Logs Stream */}
      <div className="space-y-3">
        {filteredLogs.map((log: EventLog) => {
          const isExpanded = expandedLogId === log.id;

          return (
            <div
              key={log.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-4.5 hover:border-slate-700 transition space-y-3 shadow-md"
            >
              {/* Top Meta Line */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border ${
                      severityBadgeColors[log.severity]
                    }`}
                  >
                    {log.severity}
                  </span>
                  <span className="font-mono text-xs font-bold text-white">{log.title}</span>
                  <span className="text-[11px] px-2 py-0.2 rounded bg-slate-950 border border-slate-800 font-mono text-slate-400">
                    {log.type.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
                  <span>{log.simulatedTime}</span>
                  <span className="text-slate-600">•</span>
                  <span className="text-slate-300 flex items-center gap-1 font-sans">
                    <User className="w-3 h-3 text-indigo-400" />
                    {log.actor}
                  </span>
                </div>
              </div>

              {/* Description */}
              <p className="text-xs text-slate-200 leading-relaxed pl-1">{log.description}</p>

              {/* Explicit "WHY" Reasoning Box */}
              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 space-y-1 text-xs">
                <div className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" />
                  System Reasoning & Decision Rationale:
                </div>
                <div className="text-slate-300 font-mono text-[11px] leading-relaxed">
                  {log.decisionReason}
                </div>
              </div>

              {/* Footer Meta & Inspect Links */}
              <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
                <div className="flex items-center gap-3">
                  {log.orderId && (
                    <button
                      onClick={() => setInspectOrderId(log.orderId || null)}
                      className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-indigo-300 hover:text-white hover:border-indigo-500/50 transition flex items-center gap-1 font-mono text-[11px]"
                    >
                      <span>Order #{log.orderId}</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                  {log.sku && (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 font-mono text-[11px]">
                      SKU: {log.sku}
                    </span>
                  )}
                </div>

                {log.metricsSnapshot && (
                  <button
                    onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                    className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 font-medium transition"
                  >
                    <Code2 className="w-3 h-3" />
                    <span>{isExpanded ? 'Hide Metrics' : 'View Metrics Payload'}</span>
                    {isExpanded ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                )}
              </div>

              {/* JSON Metrics Payload */}
              {isExpanded && log.metricsSnapshot && (
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-400 overflow-x-auto">
                  <pre>{JSON.stringify(log.metricsSnapshot, null, 2)}</pre>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Order Timeline Drawer */}
      {selectedOrder && (
        <OrderTimelineDrawer
          order={selectedOrder}
          isOpen={Boolean(selectedOrder)}
          onClose={() => setInspectOrderId(null)}
        />
      )}
    </div>
  );
}
