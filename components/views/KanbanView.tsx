'use client';

import React, { useState } from 'react';
import { useWarehouse } from '@/context/WarehouseContext';
import {
  Order,
  OrderItem,
  OrderStatus,
  PickBatch,
  PickRouteStep,
  StaffPicker,
  WarehouseBin,
  WarehouseZone,
} from '@/lib/types/warehouse';
import { DamagedReportModal } from '../modals/DamagedReportModal';
import { OrderTimelineDrawer } from '../modals/OrderTimelineDrawer';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  PackageCheck,
  PackageX,
  Route,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Truck,
  User,
  Users,
} from 'lucide-react';

const KANBAN_COLUMNS: {
  status: OrderStatus;
  title: string;
  badgeColor: string;
  icon: any;
}[] = [
  { status: 'ALLOCATED', title: 'To Pick (Allocated)', badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30', icon: Boxes },
  { status: 'PICKING', title: 'Picking in Progress', badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30', icon: User },
  { status: 'PACKING', title: 'Packing Station', badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30', icon: PackageCheck },
  { status: 'QUALITY_CHECK', title: 'Quality Control (QC)', badgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/30', icon: ShieldCheck },
  { status: 'DISPATCHED', title: 'Ready to Dispatch', badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30', icon: Truck },
];

export function KanbanView() {
  const { state, transitionOrder, injectDamagedDemo } = useWarehouse();
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [damagedOrder, setDamagedOrder] = useState<Order | null>(null);
  const [activeZoneMap, setActiveZoneMap] = useState<string>('ZONE-A');

  if (!state) return null;

  const { orders, pickers, pickBatches, zones, bins } = state;

  const activeBatch = pickBatches.find((b: PickBatch) => b.zoneId === activeZoneMap) || pickBatches[0];
  const currentZone = zones.find((z: WarehouseZone) => z.id === activeZoneMap) || zones[0];
  const zoneBins = bins.filter((b: WarehouseBin) => b.zoneId === activeZoneMap);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
        <div className="space-y-1">
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-indigo-400" />
            <span>Fulfillment Operations Kanban & Route Map</span>
          </h1>
          <p className="text-xs text-slate-400">
            Real-time stage transitions, multi-order zone batching, picker route heuristics, and exception quarantine triggers.
          </p>
        </div>

        <button
          onClick={injectDamagedDemo}
          className="px-4 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-500 text-white transition flex items-center gap-2 shadow-lg shadow-rose-950/50"
        >
          <PackageX className="w-4 h-4 text-amber-300" />
          Inject Damaged QC Exception
        </button>
      </div>

      {/* Top Split: Interactive Pick Route Warehouse Map + Picker Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Warehouse Route Visualizer */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <Route className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-white">Warehouse Pick Route Heuristic Visualizer</h2>
            </div>

            {/* Zone Selector Buttons */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
              {zones.map((z: WarehouseZone) => (
                <button
                  key={z.id}
                  onClick={() => setActiveZoneMap(z.id)}
                  className={`px-3 py-1 rounded-lg font-semibold transition ${
                    activeZoneMap === z.id
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {z.name.split('—')[0].trim()}
                  {z.isCongested && <span className="ml-1 text-rose-400 font-bold">⚠️</span>}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Route Canvas / SVG Grid */}
          <div className="relative w-full h-64 bg-slate-950 border border-slate-800/80 rounded-xl overflow-hidden p-4 select-none">
            {/* Grid layout background */}
            <div
              className="absolute inset-0 opacity-15"
              style={{
                backgroundImage:
                  'radial-gradient(circle, #4f46e5 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />

            {/* Aisle Labels */}
            <div className="absolute top-2 left-4 text-[10px] font-mono text-slate-500">
              {currentZone?.description}
            </div>

            {/* SVG Connecting Route Path */}
            {activeBatch && activeBatch.steps.length > 1 && (
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                <polyline
                  points={activeBatch.steps.map((s: PickRouteStep) => `${s.xCoord * 3.5 + 40},${s.yCoord * 2.2 + 20}`).join(' ')}
                  fill="none"
                  stroke="#6366f1"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  className="animate-pulse"
                />
              </svg>
            )}

            {/* Bins on Canvas */}
            <div className="relative w-full h-full">
              {zoneBins.map((bin: WarehouseBin) => {
                const step = activeBatch?.steps.find((s: PickRouteStep) => s.binId === bin.binId);
                return (
                  <div
                    key={bin.binId}
                    className={`absolute p-2 rounded-lg border text-[10px] font-mono transition transform hover:scale-110 flex flex-col items-center justify-center cursor-pointer shadow-lg ${
                      step
                        ? 'bg-indigo-600/30 border-indigo-400 text-white shadow-indigo-500/20 ring-2 ring-indigo-500/50'
                        : 'bg-slate-900/80 border-slate-800 text-slate-400'
                    }`}
                    style={{
                      left: `${bin.xCoord}%`,
                      top: `${bin.yCoord}%`,
                    }}
                    title={`Bin: ${bin.binId} | SKUs: ${bin.skus.join(', ')}`}
                  >
                    <div className="font-bold flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-indigo-400" />
                      {bin.aisle}-{bin.bin}
                    </div>
                    {step && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-500 text-white font-bold mt-0.5">
                        Step #{step.sequence}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Batch Overview Banner */}
          {activeBatch && (
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <span className="font-bold text-white flex items-center gap-2">
                  Active Pick Batch: {activeBatch.batchId}
                  <span className="text-[10px] font-normal px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono">
                    {activeBatch.steps.length} Route Steps
                  </span>
                </span>
                <p className="text-[11px] text-slate-400">
                  Batches {activeBatch.orderIds.length} orders to minimize picker travel. Est. Pick Time: {activeBatch.estimatedMinutes} mins.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right 1 Col: Staff Pickers Roster */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <Users className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-white">Staff Pickers Roster</h2>
            </div>
            <span className="text-xs font-mono text-slate-400">{pickers.length} Active</span>
          </div>

          <div className="space-y-2.5 max-h-[340px] overflow-y-auto">
            {pickers.map((picker: StaffPicker) => (
              <div
                key={picker.id}
                className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5 text-xs hover:border-slate-700 transition"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{picker.avatar}</span>
                    <span className="font-bold text-white">{picker.name}</span>
                  </div>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                      picker.status === 'PICKING'
                        ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {picker.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate">{picker.currentTask}</div>
                <div className="pt-1 border-t border-slate-800/80 text-[10px] text-slate-400 flex items-center justify-between">
                  <span>Zone: <strong className="text-slate-300">{picker.zoneAssigned}</strong></span>
                  <span className="font-mono text-emerald-400 font-bold">{picker.speedRating} items/min</span>
                  <span>Done: <strong className="text-white">{picker.tasksCompletedToday}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5-Column Kanban Board */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-300 uppercase tracking-wider">
          <span>Live Operations Kanban Board</span>
          <span className="text-slate-400 font-normal">Click card to view timeline or advance stage</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {KANBAN_COLUMNS.map((col) => {
            const columnOrders = orders.filter((o: Order) => {
              if (col.status === 'ALLOCATED') {
                return (
                  ['ORDER_CREATED', 'PRIORITY_ASSIGNED', 'INVENTORY_CHECKED', 'ALLOCATED'].includes(o.status) &&
                  o.allocationStatus !== 'BACKORDERED'
                );
              }
              return o.status === col.status;
            });

            return (
              <div
                key={col.status}
                className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3 min-h-[500px]"
              >
                {/* Column Header */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <col.icon className="w-4 h-4 text-indigo-400" />
                    <span className="font-bold text-xs text-white">{col.title}</span>
                  </div>
                  <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${col.badgeColor}`}>
                    {columnOrders.length}
                  </span>
                </div>

                {/* Cards List */}
                <div className="flex-1 space-y-3 overflow-y-auto max-h-[600px] pr-1">
                  {columnOrders.map((order: Order) => {
                    const isOverdue = order.priorityBreakdown?.isOverdue;

                    return (
                      <div
                        key={order.id}
                        onClick={() => setSelectedOrder(order)}
                        className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-indigo-500/50 transition cursor-pointer space-y-2.5 shadow-md group"
                      >
                        {/* Top: ID & Priority */}
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-xs text-white">
                            #{order.id}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-md font-mono font-bold border ${
                              order.priorityBreakdown?.tier === 'Critical' || isOverdue
                                ? 'bg-red-500/20 text-red-300 border-red-500/30'
                                : order.priorityBreakdown?.tier === 'High'
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                : 'bg-slate-800 text-slate-300 border-slate-700'
                            }`}
                          >
                            {order.priorityScore.toFixed(2)}
                          </span>
                        </div>

                        {/* Customer & Value */}
                        <div>
                          <div className="font-semibold text-xs text-slate-200 truncate">
                            {order.customerName}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 mt-0.5 font-mono">
                            <span className="text-emerald-400 font-bold">
                              ${order.orderValue.toLocaleString()}
                            </span>
                            <span className={isOverdue ? 'text-rose-400 font-bold' : 'text-slate-400'}>
                              {isOverdue ? 'OVERDUE' : `${order.priorityBreakdown?.hoursUntilSla}h left`}
                            </span>
                          </div>
                        </div>

                        {/* Line Items Summary */}
                        <div className="text-[10px] text-slate-400 border-t border-slate-800/80 pt-2 flex items-center justify-between">
                          <span>{order.items.length} SKUs</span>
                          <span className="font-mono font-medium text-slate-300">
                            {order.items.reduce((s: number, i: OrderItem) => s + (i.allocatedQty || i.requestedQty), 0)} pcs
                          </span>
                        </div>

                        {/* Actions on Card */}
                        <div className="pt-1 flex items-center justify-between gap-2">
                          {['PACKING', 'QUALITY_CHECK'].includes(order.status) && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDamagedOrder(order);
                              }}
                              className="p-1.5 text-[10px] rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/20 hover:bg-rose-500/20 transition flex items-center gap-1"
                              title="Report damaged item in QC"
                            >
                              <PackageX className="w-3 h-3 text-rose-400" />
                              QC Defect
                            </button>
                          )}

                          {col.status !== 'DISPATCHED' && (
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                const nextColIndex = KANBAN_COLUMNS.findIndex((c) => c.status === col.status) + 1;
                                if (nextColIndex < KANBAN_COLUMNS.length) {
                                  await transitionOrder(
                                    order.id,
                                    KANBAN_COLUMNS[nextColIndex].status,
                                    `Quick action advanced to ${KANBAN_COLUMNS[nextColIndex].title}`
                                  );
                                }
                              }}
                              className="ml-auto p-1.5 text-[10px] rounded-lg bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white transition flex items-center gap-1 font-semibold"
                              title="Advance to next fulfillment stage"
                            >
                              <span>Next</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modals */}
      {selectedOrder && (
        <OrderTimelineDrawer
          order={selectedOrder}
          isOpen={Boolean(selectedOrder)}
          onClose={() => setSelectedOrder(null)}
        />
      )}

      {damagedOrder && (
        <DamagedReportModal
          order={damagedOrder}
          isOpen={Boolean(damagedOrder)}
          onClose={() => setDamagedOrder(null)}
        />
      )}
    </div>
  );
}
