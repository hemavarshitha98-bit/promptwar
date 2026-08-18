'use client';

import React from 'react';
import { PriorityBreakdown } from '@/lib/types/warehouse';
import { PRIORITY_WEIGHTS } from '@/lib/engine/priority-engine';
import { AlertTriangle, Clock, ShieldAlert, Sparkles, X } from 'lucide-react';

interface PriorityExplainModalProps {
  orderId: string;
  customerName: string;
  breakdown: PriorityBreakdown;
  orderValue: number;
  penaltyRisk: number;
  isOpen: boolean;
  onClose: () => void;
}

export function PriorityExplainModal({
  orderId,
  customerName,
  breakdown,
  orderValue,
  penaltyRisk,
  isOpen,
  onClose,
}: PriorityExplainModalProps) {
  if (!isOpen) return null;

  const tierColors = {
    Critical: 'bg-red-500/15 text-red-400 border-red-500/30',
    High: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    Medium: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    Low: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2">
                Order Priority Mathematical Audit
                <span className={`text-xs px-2.5 py-0.5 rounded-full border font-semibold ${tierColors[breakdown.tier]}`}>
                  {breakdown.tier} ({breakdown.finalScore.toFixed(2)})
                </span>
              </h2>
              <p className="text-xs text-slate-400">Order #{orderId} • {customerName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Formula Overview */}
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 font-mono text-xs space-y-2">
            <div className="text-slate-400 font-sans text-xs uppercase tracking-wider font-semibold">
              Decision Engine Algorithm
            </div>
            <div className="text-indigo-300 font-medium text-sm leading-relaxed">
              Priority Score = (0.35 × SLA_Urgency) + (0.25 × Tier_Weight) + (0.20 × Order_Value_Norm) + (0.20 × Penalty_Risk_Norm)
            </div>
            <div className="pt-2 border-t border-slate-800/80 text-emerald-400">
              Computed: {breakdown.formulaString}
            </div>
          </div>

          {/* Overdue / Starvation Flags */}
          {breakdown.isOverdue && (
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 text-xs">
              <ShieldAlert className="w-5 h-5 flex-shrink-0 text-red-400" />
              <div>
                <span className="font-bold">Hard SLA Breach Override:</span> Order promised deadline has elapsed ({breakdown.hoursUntilSla}h remaining). Score automatically boosted to Critical priority.
              </div>
            </div>
          )}

          {breakdown.starvationEscalated && (
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-300 text-xs">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 text-amber-400" />
              <div>
                <span className="font-bold">Starvation Guard Active:</span> Order has been waiting {breakdown.starvationHoursWaiting?.toFixed(1)}h with approaching deadline. Applied +0.20 priority boost to prevent perpetual skipping by rush orders.
              </div>
            </div>
          )}

          {/* 4 Factor Visual Decomposition */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Factor 1: SLA Urgency */}
            <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  SLA Urgency (35%)
                </span>
                <span className="font-mono font-bold text-indigo-400">
                  {breakdown.slaUrgencyScore.toFixed(2)} / 1.00
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-indigo-400 rounded-full"
                  style={{ width: `${breakdown.slaUrgencyScore * 100}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                {breakdown.hoursUntilSla <= 0
                  ? 'Deadline passed (Overdue)'
                  : `${breakdown.hoursUntilSla} hours remaining until promised ship time.`}
              </p>
            </div>

            {/* Factor 2: Customer Tier */}
            <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Customer Tier Weight (25%)
                </span>
                <span className="font-mono font-bold text-amber-400">
                  {breakdown.customerTierWeight.toFixed(2)} / 1.00
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full"
                  style={{ width: `${breakdown.customerTierWeight * 100}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Tier mapping: VIP (1.0) • Standard (0.6) • New (0.4)
              </p>
            </div>

            {/* Factor 3: Order Value */}
            <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Order Value Norm (20%)</span>
                <span className="font-mono font-bold text-emerald-400">
                  {breakdown.orderValueNormalized.toFixed(2)} / 1.00
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full"
                  style={{ width: `${breakdown.orderValueNormalized * 100}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Value: ${orderValue.toLocaleString()} (Min-Max scaled across active order pool)
              </p>
            </div>

            {/* Factor 4: Penalty Risk */}
            <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Penalty Risk Norm (20%)</span>
                <span className="font-mono font-bold text-rose-400">
                  {breakdown.penaltyRiskNormalized.toFixed(2)} / 1.00
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-rose-400 rounded-full"
                  style={{ width: `${breakdown.penaltyRiskNormalized * 100}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Late SLA Penalty: ${penaltyRisk.toLocaleString()} at risk if delayed.
              </p>
            </div>
          </div>

          {/* Tier Bucketing Guide */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
            <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2.5">
              Priority Tier Classification Thresholds
            </h4>
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300">
                <div className="font-bold">Critical</div>
                <div className="text-[10px] text-slate-400">≥ 0.80 or Overdue</div>
              </div>
              <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300">
                <div className="font-bold">High</div>
                <div className="text-[10px] text-slate-400">0.60 – 0.79</div>
              </div>
              <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-300">
                <div className="font-bold">Medium</div>
                <div className="text-[10px] text-slate-400">0.40 – 0.59</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-500/10 border border-slate-500/20 text-slate-300">
                <div className="font-bold">Low</div>
                <div className="text-[10px] text-slate-400">&lt; 0.40</div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/60 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
          >
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  );
}
