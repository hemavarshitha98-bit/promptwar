'use client';

import React, { useState } from 'react';
import { Order, OrderStatus } from '@/lib/types/warehouse';
import { useWarehouse } from '@/context/WarehouseContext';
import { PriorityExplainModal } from './PriorityExplainModal';
import { DamagedReportModal } from './DamagedReportModal';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  PackageCheck,
  PackageX,
  ShieldCheck,
  Truck,
  User,
  X,
} from 'lucide-react';

const STAGES_ORDER: { status: OrderStatus; label: string; icon: any }[] = [
  { status: 'ORDER_CREATED', label: 'Created', icon: Clock },
  { status: 'PRIORITY_ASSIGNED', label: 'Priority Scored', icon: ShieldCheck },
  { status: 'INVENTORY_CHECKED', label: 'Stock Verified', icon: PackageCheck },
  { status: 'ALLOCATED', label: 'Allocated', icon: CheckCircle2 },
  { status: 'PICKING', label: 'Picking', icon: User },
  { status: 'PACKING', label: 'Packing', icon: PackageCheck },
  { status: 'QUALITY_CHECK', label: 'Quality Check', icon: ShieldCheck },
  { status: 'DISPATCHED', label: 'Dispatched', icon: Truck },
];

interface OrderTimelineDrawerProps {
  order: Order;
  isOpen: boolean;
  onClose: () => void;
}

export function OrderTimelineDrawer({ order, isOpen, onClose }: OrderTimelineDrawerProps) {
  const { transitionOrder } = useWarehouse();
  const [showPriorityModal, setShowPriorityModal] = useState(false);
  const [showDamagedModal, setShowDamagedModal] = useState(false);
  const [isAdvancing, setIsAdvancing] = useState(false);

  if (!isOpen) return null;

  const currentStageIndex = STAGES_ORDER.findIndex((s) => s.status === order.status);
  const nextStage = currentStageIndex < STAGES_ORDER.length - 1 ? STAGES_ORDER[currentStageIndex + 1] : null;

  const handleAdvance = async () => {
    if (!nextStage) return;
    setIsAdvancing(true);
    await transitionOrder(
      order.id,
      nextStage.status,
      `Operator advanced stage to ${nextStage.label}`
    );
    setIsAdvancing(false);
  };

  const tierColors = {
    VIP: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Standard: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    New: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  };

  const allocColors = {
    FULL: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    PARTIAL: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    BACKORDERED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    UNALLOCATED: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="bg-slate-900 border-l border-slate-800 w-full max-w-2xl h-full shadow-2xl flex flex-col text-slate-100 overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
            <div className="flex items-center gap-3">
              <span className="font-mono font-bold text-xl text-white">#{order.id}</span>
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${tierColors[order.customerTier]}`}>
                {order.customerTier} Customer
              </span>
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${allocColors[order.allocationStatus]}`}>
                {order.allocationStatus}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Quick summary card */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <div className="text-[11px] text-slate-400">Customer</div>
                <div className="text-sm font-semibold text-white mt-0.5 truncate">{order.customerName}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Order Value</div>
                <div className="text-sm font-semibold font-mono text-emerald-400 mt-0.5">
                  ${order.orderValue.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Penalty Risk</div>
                <div className="text-sm font-semibold font-mono text-rose-400 mt-0.5">
                  ${order.penaltyRisk.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Priority Score</div>
                <button
                  onClick={() => setShowPriorityModal(true)}
                  className="text-xs font-mono font-bold text-indigo-300 mt-0.5 flex items-center gap-1 hover:underline"
                >
                  {order.priorityScore.toFixed(2)} ({order.priorityBreakdown?.tier})
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Workflow Stepper Bar */}
            <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-300 uppercase tracking-wider">
                <span>Workflow State Machine (Strict Sequence)</span>
                <span className="text-indigo-400 font-mono">Stage {currentStageIndex + 1}/8</span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 pt-1">
                {STAGES_ORDER.map((stage, idx) => {
                  const isCompleted = idx < currentStageIndex;
                  const isCurrent = idx === currentStageIndex;
                  return (
                    <div
                      key={stage.status}
                      className={`p-2 rounded-lg text-center flex flex-col items-center justify-center gap-1 border transition ${
                        isCurrent
                          ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-500/20'
                          : isCompleted
                          ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-400'
                          : 'bg-slate-950/30 border-slate-800 text-slate-500'
                      }`}
                    >
                      <stage.icon className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-medium leading-tight">{stage.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Order Items Table */}
            <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Order Line Items ({order.items.length})
                </span>
                <span className="text-xs text-slate-400">
                  Partial shipments allowed: {order.allowPartialShipment ? 'Yes' : 'No'}
                </span>
              </div>

              <div className="space-y-2">
                {order.items.map((item) => (
                  <div
                    key={item.sku}
                    className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">
                        {item.productName}{' '}
                        <span className="font-mono text-slate-400 font-normal">({item.sku})</span>
                      </div>
                      {item.substitutedSku && (
                        <div className="text-[11px] text-amber-300 mt-0.5">
                          Substituted with: <span className="font-mono font-bold">{item.substitutedSku}</span> ({item.substitutionReason})
                        </div>
                      )}
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-white">
                        Allocated:{' '}
                        <span className="font-bold text-emerald-400">
                          {item.allocatedQty} / {item.requestedQty}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded ${
                          item.status === 'ALLOCATED_FULL'
                            ? 'text-emerald-400'
                            : item.status === 'ALLOCATED_PARTIAL'
                            ? 'text-amber-400'
                            : item.status === 'SUBSTITUTED'
                            ? 'text-indigo-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Complete Timeline Audit Trail */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
              <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Audited State Transitions & Decision History
              </span>

              <div className="space-y-3 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
                {order.timeline.map((evt) => (
                  <div key={evt.id} className="relative pl-7 space-y-1 text-xs">
                    <div className="absolute left-1.5 top-1.5 w-3 h-3 rounded-full bg-indigo-500 border-2 border-slate-900" />
                    <div className="flex items-center justify-between text-slate-400 text-[11px]">
                      <span className="font-semibold text-slate-200">
                        {evt.toStatus.replace(/_/g, ' ')}{' '}
                        {evt.actorName ? `• ${evt.actorName}` : `• ${evt.actor}`}
                      </span>
                      <span className="font-mono text-indigo-400">{evt.simulatedTime}</span>
                    </div>
                    <p className="text-slate-300 bg-slate-900/80 p-2.5 rounded-lg border border-slate-800/80 text-[11px] leading-relaxed">
                      {evt.reason}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer with stage advance and exception triggers */}
          <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between gap-3">
            <div>
              {['PACKING', 'QUALITY_CHECK'].includes(order.status) && (
                <button
                  onClick={() => setShowDamagedModal(true)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/20 hover:bg-rose-500/20 transition flex items-center gap-1.5"
                >
                  <PackageX className="w-3.5 h-3.5" />
                  Flag Damaged Item
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
              >
                Close
              </button>
              {nextStage && order.status !== 'DISPATCHED' && (
                <button
                  onClick={handleAdvance}
                  disabled={isAdvancing}
                  className="px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition flex items-center gap-1.5 shadow-lg shadow-indigo-900/30 disabled:opacity-50"
                >
                  {isAdvancing ? 'Advancing...' : `Advance to ${nextStage.label}`}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {showPriorityModal && order.priorityBreakdown && (
        <PriorityExplainModal
          orderId={order.id}
          customerName={order.customerName}
          breakdown={order.priorityBreakdown}
          orderValue={order.orderValue}
          penaltyRisk={order.penaltyRisk}
          isOpen={showPriorityModal}
          onClose={() => setShowPriorityModal(false)}
        />
      )}

      {showDamagedModal && (
        <DamagedReportModal
          order={order}
          isOpen={showDamagedModal}
          onClose={() => setShowDamagedModal(false)}
        />
      )}
    </>
  );
}
