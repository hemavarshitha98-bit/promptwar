'use client';

import React, { useState } from 'react';
import { ScarcityConflict } from '@/lib/types/warehouse';
import { useWarehouse } from '@/context/WarehouseContext';
import { Edit3, Lock, ShieldAlert, Sliders, X } from 'lucide-react';

interface AllocationOverrideModalProps {
  conflict: ScarcityConflict;
  isOpen: boolean;
  onClose: () => void;
}

export function AllocationOverrideModal({
  conflict,
  isOpen,
  onClose,
}: AllocationOverrideModalProps) {
  const { overrideAllocation } = useWarehouse();
  const [allocations, setAllocations] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const rec of conflict.competingOrders) {
      initial[rec.orderId] = rec.recommendedQty;
    }
    return initial;
  });
  const [reason, setReason] = useState<string>(
    'Executive override: Prioritizing critical client production SLA line.'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const totalAssigned = Object.values(allocations).reduce((sum, v) => sum + v, 0);
  const isOverAllocated = totalAssigned > conflict.availableStock;

  const handleQtyChange = (orderId: string, val: number) => {
    setAllocations((prev) => ({
      ...prev,
      [orderId]: Math.max(0, val),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOverAllocated || !reason.trim()) return;

    setIsSubmitting(true);
    await overrideAllocation(conflict.sku, allocations, reason);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Manual Allocation Override Protocol</h2>
              <p className="text-xs text-slate-400">
                SKU: {conflict.sku} • {conflict.productName}
              </p>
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
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Stock balance bar */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-400">Available Stock Budget</div>
              <div className="text-lg font-bold font-mono text-emerald-400">
                {conflict.availableStock} units
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400 text-right">Total Assigned</div>
              <div
                className={`text-lg font-bold font-mono text-right ${
                  isOverAllocated ? 'text-rose-400' : 'text-indigo-400'
                }`}
              >
                {totalAssigned} / {conflict.availableStock} units
              </div>
            </div>
          </div>

          {isOverAllocated && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs text-rose-300">
              <ShieldAlert className="w-4 h-4 text-rose-400 flex-shrink-0" />
              <span>
                Total assigned ({totalAssigned}) exceeds physical available stock ({conflict.availableStock}). Please reduce quantities.
              </span>
            </div>
          )}

          {/* Orders allocation inputs */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Adjust Allocation per Competing Order
            </div>

            {conflict.competingOrders.map((rec) => (
              <div
                key={rec.orderId}
                className="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-white">#{rec.orderId}</span>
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
                    <span className="text-xs font-medium text-slate-300">{rec.customerName}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Requested: <span className="font-mono text-slate-200">{rec.requestedQty}</span> | System Rec: <span className="font-mono text-indigo-300">{rec.recommendedQty}</span> ({rec.action})
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Override:</span>
                  <input
                    type="number"
                    min="0"
                    max={rec.requestedQty}
                    value={allocations[rec.orderId] ?? rec.recommendedQty}
                    onChange={(e) => handleQtyChange(rec.orderId, parseInt(e.target.value) || 0)}
                    className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-center font-mono font-bold text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Reason Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Mandatory Audit Reason for Override
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
              placeholder="State reason for overriding algorithmic allocation..."
              required
            />
          </div>

          {/* Footer actions */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isOverAllocated}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 transition flex items-center gap-1.5 shadow-lg shadow-amber-900/30 disabled:opacity-50"
            >
              <Edit3 className="w-4 h-4" />
              {isSubmitting ? 'Saving Override...' : 'Apply & Audit Log Override'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
