'use client';

import React, { useState } from 'react';
import { useWarehouse } from '@/context/WarehouseContext';
import { PriorityExplainModal } from '../modals/PriorityExplainModal';
import { OrderTimelineDrawer } from '../modals/OrderTimelineDrawer';
import { ReorderMathModal } from '../modals/ReorderMathModal';
import { AllocationOverrideModal } from '../modals/AllocationOverrideModal';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock,
  DollarSign,
  ExternalLink,
  Flame,
  Package,
  Route,
  ShieldAlert,
  Sliders,
  Sparkles,
  TrendingUp,
  Truck,
  Zap,
} from 'lucide-react';

import { EventLog, Order, Product, ScarcityRecommendation, WarehouseZone } from '@/lib/types/warehouse';

export function DashboardView() {
  const {
    state,
    setActiveTab,
    setSelectedOrderId,
    setSelectedSku,
    injectScarcityDemo,
    injectDamagedDemo,
    injectVipRushDemo,
  } = useWarehouse();

  const [explainOrder, setExplainOrder] = useState<any>(null);
  const [timelineOrder, setTimelineOrder] = useState<any>(null);
  const [inspectProduct, setInspectProduct] = useState<any>(null);
  const [overrideConflict, setOverrideConflict] = useState<any>(null);

  if (!state) return null;

  const { orders, products, scarcityConflicts, eventLogs, simulation, zones } = state;

  const openOrders = orders.filter((o: Order) => o.status !== 'DISPATCHED');
  const criticalOrders = openOrders.filter(
    (o: Order) => o.priorityBreakdown?.tier === 'Critical' || o.priorityBreakdown?.isOverdue
  );
  const totalPenaltyAtRisk = openOrders.reduce((sum: number, o: Order) => sum + (o.penaltyRisk || 0), 0);
  const lowStockSkus = products.filter((p: Product) => p.isReorderNow || p.isOutOfStock);
  const outOfStockSkus = products.filter((p: Product) => p.isOutOfStock);
  const primaryConflict = scarcityConflicts[0];

  const congestedZones = zones.filter((z: WarehouseZone) => z.isCongested);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner / Headline */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
        <div className="space-y-1">
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2.5">
            <span>Warehouse Operations Command Center</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono font-normal">
              Autonomous Decision Engine Active
            </span>
          </h1>
          <p className="text-xs text-slate-400">
            Real-time multi-factor prioritization, scarce stock optimization, and cascading exception audit trail.
          </p>
        </div>

        {/* Quick Demo Launchers */}
        <div className="flex items-center gap-2">
          <button
            onClick={injectScarcityDemo}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/20 hover:bg-amber-500/20 transition flex items-center gap-1.5"
            title="Inject Scarcity Contention scenario"
          >
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            Trigger Scarcity Arena
          </button>
          <button
            onClick={injectDamagedDemo}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/20 hover:bg-rose-500/20 transition flex items-center gap-1.5"
            title="Inject Damaged Batch Exception"
          >
            <AlertOctagon className="w-3.5 h-3.5 text-rose-400" />
            Trigger QC Exception
          </button>
          <button
            onClick={injectVipRushDemo}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 hover:bg-cyan-500/20 transition flex items-center gap-1.5"
            title="Inject VIP Rush Order"
          >
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
            Trigger VIP Rush
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Active Orders */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">Active Fulfillment Pipeline</span>
            <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl font-bold font-mono text-white">{openOrders.length}</div>
            <span className="text-xs text-slate-400 font-mono">
              {criticalOrders.length} Critical / At-Risk
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full"
              style={{ width: `${(openOrders.length / 30) * 100}%` }}
            />
          </div>
        </div>

        {/* KPI 2: Penalty Risk at Stake */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">SLA Penalty Revenue at Risk</span>
            <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl font-bold font-mono text-rose-400">
              ${totalPenaltyAtRisk.toLocaleString()}
            </div>
            <span className="text-xs text-rose-300 font-mono">
              {simulation.slaBreachesToday} Breached
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-rose-400 rounded-full"
              style={{ width: `${Math.min(100, (totalPenaltyAtRisk / 10000) * 100)}%` }}
            />
          </div>
        </div>

        {/* KPI 3: Stockout & Reorder SKU Count */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">Reorder Point Breaches</span>
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl font-bold font-mono text-amber-400">
              {lowStockSkus.length} <span className="text-xs text-slate-400 font-normal">SKUs</span>
            </div>
            <span className="text-xs text-amber-300 font-mono">
              {outOfStockSkus.length} Zero Stock
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full"
              style={{ width: `${(lowStockSkus.length / products.length) * 100}%` }}
            />
          </div>
        </div>

        {/* KPI 4: Today's Dispatches & SLA Rate */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">Dispatches & On-Time SLA</span>
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl font-bold font-mono text-emerald-400">
              {simulation.totalDispatchesToday} <span className="text-xs text-slate-400 font-normal">orders</span>
            </div>
            <span className="text-xs text-emerald-300 font-mono font-bold">96.8% SLA</span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: '96.8%' }} />
          </div>
        </div>
      </div>

      {/* Active Congestion / Bottleneck Warning Banner */}
      {congestedZones.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-amber-200">
                Aisle Congestion Alert: {congestedZones.map((z: WarehouseZone) => z.name).join(', ')}
              </h4>
              <p className="text-xs text-amber-300/80">
                2 pickers operating simultaneously in Aisle B1. Dynamic batch router recommending alternate pick sequences.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('kanban')}
            className="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 transition flex items-center gap-1.5 flex-shrink-0"
          >
            Inspect Picking Map
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Split: Scarcity Arena Showcase + Live Decisions Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Featured Scarcity Contention Arena */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <Sliders className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-white">Active Scarcity Contention Arena</h2>
            </div>
            <button
              onClick={() => setActiveTab('allocation')}
              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
            >
              View Full Arena ({scarcityConflicts.length})
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {primaryConflict ? (
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-5">
              {/* Conflict Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-base text-white">
                      {primaryConflict.sku}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
                      Deficit: -{primaryConflict.deficit} units
                    </span>
                    {primaryConflict.resolutionStatus === 'OPERATOR_OVERRIDDEN' && (
                      <span className="text-xs px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/30 font-semibold">
                        Manual Override Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{primaryConflict.productName}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setOverrideConflict(primaryConflict)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5"
                  >
                    <Sliders className="w-3.5 h-3.5 text-amber-400" />
                    Override Allocation
                  </button>
                </div>
              </div>

              {/* Visual Stock Allocation Bar */}
              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    Available Stock:{' '}
                    <span className="font-mono font-bold text-emerald-400">
                      {primaryConflict.availableStock} units
                    </span>
                  </span>
                  <span className="text-slate-400">
                    Total Demand across {primaryConflict.competingOrders.length} Orders:{' '}
                    <span className="font-mono font-bold text-rose-400">
                      {primaryConflict.totalRequested} units
                    </span>
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden flex">
                  <div
                    className="h-full bg-emerald-500"
                    style={{
                      width: `${(primaryConflict.availableStock / primaryConflict.totalRequested) * 100}%`,
                    }}
                    title={`Available Stock (${primaryConflict.availableStock})`}
                  />
                  <div
                    className="h-full bg-rose-500/80 animate-pulse"
                    style={{
                      width: `${(primaryConflict.deficit / primaryConflict.totalRequested) * 100}%`,
                    }}
                    title={`Deficit Gap (${primaryConflict.deficit})`}
                  />
                </div>
              </div>

              {/* Competing Orders Recommendations */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Algorithmic Allocation Reasoning & Recommendations
                </div>

                {primaryConflict.competingOrders.map((rec: ScarcityRecommendation) => (
                  <div
                    key={rec.orderId}
                    className="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-slate-700 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white">#{rec.orderId}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                            rec.customerTier === 'VIP'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                              : rec.customerTier === 'Standard'
                              ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                              : 'bg-slate-500/15 text-slate-300 border-slate-500/30'
                          }`}
                        >
                          {rec.customerTier}
                        </span>
                        <span className="text-slate-300 font-medium">{rec.customerName}</span>
                        {rec.starvationGuarded && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold">
                            Starvation Protected
                          </span>
                        )}
                      </div>
                      <p className="text-slate-400 text-[11px] leading-relaxed">
                        {rec.reason}
                      </p>
                    </div>

                    <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1 flex-shrink-0">
                      <div className="font-mono font-bold text-sm">
                        <span className="text-emerald-400">{rec.recommendedQty}</span>
                        <span className="text-slate-500"> / {rec.requestedQty} units</span>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                          rec.action === 'FULL_SHIP'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : rec.action === 'PARTIAL_SHIP'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : rec.action === 'SUBSTITUTE'
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {rec.action.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <div className="font-bold text-white">No Active Contention Conflicts</div>
              <p className="text-xs text-slate-400">All pending order demand is currently satisfied by available stock.</p>
            </div>
          )}
        </div>

        {/* Right 1 Col: Live Decision Engine Trail */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <Activity className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-white">Today's Decision Audit Feed</h2>
            </div>
            <button
              onClick={() => setActiveTab('decisions')}
              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
            >
              All ({eventLogs.length})
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 max-h-[480px] overflow-y-auto">
            {eventLogs.slice(0, 6).map((log: EventLog) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5 text-xs hover:border-slate-700 transition"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-semibold text-xs ${
                      log.severity === 'critical'
                        ? 'text-rose-400'
                        : log.severity === 'warning'
                        ? 'text-amber-400'
                        : log.severity === 'success'
                        ? 'text-emerald-400'
                        : 'text-indigo-400'
                    }`}
                  >
                    {log.title}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">{log.simulatedTime}</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">{log.description}</p>
                <div className="pt-1 border-t border-slate-800/60 text-[10px] text-slate-400 flex items-center justify-between">
                  <span>Actor: {log.actor}</span>
                  {log.orderId && (
                    <button
                      onClick={() => {
                        const target = orders.find((o: Order) => o.id === log.orderId);
                        if (target) setTimelineOrder(target);
                      }}
                      className="text-indigo-400 hover:underline flex items-center gap-0.5"
                    >
                      #{log.orderId}
                      <ExternalLink className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modals */}
      {explainOrder && explainOrder.priorityBreakdown && (
        <PriorityExplainModal
          orderId={explainOrder.id}
          customerName={explainOrder.customerName}
          breakdown={explainOrder.priorityBreakdown}
          orderValue={explainOrder.orderValue}
          penaltyRisk={explainOrder.penaltyRisk}
          isOpen={Boolean(explainOrder)}
          onClose={() => setExplainOrder(null)}
        />
      )}

      {timelineOrder && (
        <OrderTimelineDrawer
          order={timelineOrder}
          isOpen={Boolean(timelineOrder)}
          onClose={() => setTimelineOrder(null)}
        />
      )}

      {overrideConflict && (
        <AllocationOverrideModal
          conflict={overrideConflict}
          isOpen={Boolean(overrideConflict)}
          onClose={() => setOverrideConflict(null)}
        />
      )}
    </div>
  );
}
