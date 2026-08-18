'use client';

import React, { useState } from 'react';
import { useWarehouse } from '@/context/WarehouseContext';
import { ScarcityConflict, ScarcityRecommendation } from '@/lib/types/warehouse';
import { AllocationOverrideModal } from '../modals/AllocationOverrideModal';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Edit3,
  Flame,
  Info,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Zap,
} from 'lucide-react';

export function AllocationArenaView() {
  const { state, injectScarcityDemo } = useWarehouse();
  const [selectedConflict, setSelectedConflict] = useState<ScarcityConflict | null>(null);

  if (!state) return null;

  const { scarcityConflicts } = state;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
        <div className="space-y-1">
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-indigo-400" />
            <span>Allocation & Scarcity Conflict Arena</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">
              {scarcityConflicts.length} Active Contention Battles
            </span>
          </h1>
          <p className="text-xs text-slate-400">
            Autonomous resolution of scarce inventory: greedy priority ranking, starvation guard protection, 70% threshold partial-ship logic, and substitution routing.
          </p>
        </div>

        <button
          onClick={injectScarcityDemo}
          className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 transition flex items-center gap-2 shadow-lg shadow-amber-950/50"
        >
          <Flame className="w-4 h-4 text-slate-950" />
          Inject Scarcity Conflict Scenario
        </button>
      </div>

      {/* Rules Explainer Alert Banner */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1">
          <div className="font-bold text-indigo-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            1. Greedy Priority with Starvation Guard
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Allocates available stock to highest priority orders first. Orders waiting &gt;4h with SLA &lt;8h receive +0.20 boost to prevent perpetual skipping.
          </p>
        </div>

        <div className="space-y-1">
          <div className="font-bold text-amber-300 flex items-center gap-1.5">
            <PackageCheck className="w-3.5 h-3.5 text-amber-400" />
            2. 70% Threshold Partial Ship Rule
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            If remaining units fulfill &ge;70% of an order and customer is not &apos;New&apos;, the system recommends Partial Shipment (remainder backordered).
          </p>
        </div>

        <div className="space-y-1">
          <div className="font-bold text-cyan-300 flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
            3. Automated Substitution Graph
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            If partial fulfillment is &lt;70% or stock is depleted, the engine dynamically checks compatible substitute SKUs before holding for full replenishment.
          </p>
        </div>
      </div>

      {/* Scarcity Conflicts List */}
      {scarcityConflicts.length > 0 ? (
        <div className="space-y-6">
          {scarcityConflicts.map((conflict: ScarcityConflict) => {
            const hasOverrides = conflict.resolutionStatus === 'OPERATOR_OVERRIDDEN';

            return (
              <div
                key={conflict.sku}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6"
              >
                {/* Conflict Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-bold text-lg text-white">
                        {conflict.sku}
                      </span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30 font-semibold font-mono">
                        Deficit: -{conflict.deficit} units
                      </span>
                      {hasOverrides ? (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 font-semibold">
                          Manual Operator Override Active
                        </span>
                      ) : (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-semibold">
                          System Autonomous Recommendation
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 font-medium">{conflict.productName}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setSelectedConflict(conflict)}
                      className="px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition flex items-center gap-2 shadow-md shadow-indigo-950/40"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-indigo-200" />
                      Override Allocations
                    </button>
                  </div>
                </div>

                {/* Stock Budget & Deficit Visual Bar */}
                <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      Physical Stock Available:{' '}
                      <span className="font-mono font-bold text-emerald-400">
                        {conflict.availableStock} units
                      </span>
                    </span>
                    <span className="text-slate-400">
                      Total Contested Demand across {conflict.competingOrders.length} Orders:{' '}
                      <span className="font-mono font-bold text-rose-400">
                        {conflict.totalRequested} units
                      </span>
                    </span>
                  </div>

                  <div className="w-full h-4 bg-slate-800 rounded-full overflow-hidden flex shadow-inner">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300 flex items-center justify-center text-[10px] font-bold text-slate-950"
                      style={{
                        width: `${Math.min(100, (conflict.availableStock / conflict.totalRequested) * 100)}%`,
                      }}
                    >
                      {conflict.availableStock > 0 ? `${conflict.availableStock} Available` : ''}
                    </div>
                    <div
                      className="h-full bg-rose-500/80 animate-pulse transition-all duration-300 flex items-center justify-center text-[10px] font-bold text-white"
                      style={{
                        width: `${(conflict.deficit / conflict.totalRequested) * 100}%`,
                      }}
                    >
                      -{conflict.deficit} Deficit Gap
                    </div>
                  </div>
                </div>

                {/* Substitution Banner if available */}
                {conflict.hasSubstitutes && (
                  <div className="p-3.5 rounded-xl bg-cyan-950/30 border border-cyan-500/20 text-xs text-cyan-200 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 text-cyan-400 flex-shrink-0" />
                      <span>
                        <strong className="text-white">Active Substitution Route:</strong> Compatible SKU{' '}
                        <span className="font-mono font-bold text-cyan-300">
                          {conflict.substituteSkuAvailable}
                        </span>{' '}
                        has <strong className="text-white">{conflict.substituteStock}</strong> units available.
                      </span>
                    </div>
                    <span className="text-[11px] text-cyan-400/80 font-mono flex-shrink-0">
                      Auto-routing available
                    </span>
                  </div>
                )}

                {/* Competing Orders Allocation Matrix */}
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Competing Orders Greedy Priority Breakdown & Trade-Offs
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {conflict.competingOrders.map((rec: ScarcityRecommendation) => {
                      const isFull = rec.action === 'FULL_SHIP';
                      const isPartial = rec.action === 'PARTIAL_SHIP';
                      const isSub = rec.action === 'SUBSTITUTE';

                      return (
                        <div
                          key={rec.orderId}
                          className="p-4 rounded-xl bg-slate-950/50 border border-slate-800/90 hover:border-slate-700 transition flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                        >
                          <div className="space-y-1.5 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-sm text-white">
                                #{rec.orderId}
                              </span>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                                  rec.customerTier === 'VIP'
                                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                    : rec.customerTier === 'Standard'
                                    ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                                    : 'bg-slate-500/15 text-slate-300 border-slate-500/30'
                                }`}
                              >
                                {rec.customerTier} Customer
                              </span>
                              <span className="text-slate-200 font-semibold">{rec.customerName}</span>
                              <span className="font-mono text-slate-400 font-medium">
                                (Priority: {rec.priorityScore.toFixed(2)})
                              </span>
                              {rec.starvationGuarded && (
                                <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold flex items-center gap-1">
                                  <Sparkles className="w-3 h-3" /> Starvation Protected
                                </span>
                              )}
                            </div>

                            <p className="text-[11px] text-slate-300 leading-relaxed pl-0.5">
                              {rec.reason}
                            </p>
                          </div>

                          <div className="flex items-center md:flex-col md:items-end justify-between gap-1.5 flex-shrink-0">
                            <div className="font-mono font-bold text-sm">
                              <span
                                className={
                                  isFull
                                    ? 'text-emerald-400'
                                    : isPartial
                                    ? 'text-amber-400'
                                    : isSub
                                    ? 'text-cyan-400'
                                    : 'text-rose-400'
                                }
                              >
                                {rec.recommendedQty}
                              </span>
                              <span className="text-slate-500"> / {rec.requestedQty} units</span>
                            </div>

                            <span
                              className={`text-[10px] px-2.5 py-1 rounded-md font-semibold border ${
                                isFull
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                  : isPartial
                                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                  : isSub
                                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                                  : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                              }`}
                            >
                              {rec.action.replace(/_/g, ' ')}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-12 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
          <h3 className="text-lg font-bold text-white">All Inventory Demands Fully Satisfied</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            There are currently no scarcity contention bottlenecks across warehouse SKUs. Click the button above to simulate high-scarcity demand.
          </p>
        </div>
      )}

      {/* Override Modal */}
      {selectedConflict && (
        <AllocationOverrideModal
          conflict={selectedConflict}
          isOpen={Boolean(selectedConflict)}
          onClose={() => setSelectedConflict(null)}
        />
      )}
    </div>
  );
}
