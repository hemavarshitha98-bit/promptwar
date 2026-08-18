'use client';

import React, { useState } from 'react';
import { Order, Product } from '@/lib/types/warehouse';
import { useWarehouse } from '@/context/WarehouseContext';
import { AlertTriangle, PackageX, ShieldAlert, X } from 'lucide-react';

interface DamagedReportModalProps {
  order: Order;
  isOpen: boolean;
  onClose: () => void;
}

export function DamagedReportModal({ order, isOpen, onClose }: DamagedReportModalProps) {
  const { state, reportDamagedItem } = useWarehouse();
  const [selectedSku, setSelectedSku] = useState<string>(order.items[0]?.sku || '');
  const [damagedQty, setDamagedQty] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const currentItem = order.items.find((i) => i.sku === selectedSku) || order.items[0];
  const product = state?.products.find((p: Product) => p.sku === selectedSku);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSku || damagedQty <= 0) return;

    setIsSubmitting(true);
    await reportDamagedItem(order.id, selectedSku, damagedQty);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20">
              <PackageX className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Flag Damaged / Missing Item Exception</h2>
              <p className="text-xs text-slate-400">Order #{order.id} • {order.customerName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/20 text-xs text-amber-200 space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-amber-300">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Automated Cascading Decision Protocol
            </div>
            <p className="text-[11px] text-amber-200/80 leading-relaxed">
              Flagging damaged units will immediately quarantine physical stock, attempt auto-substitution or partial ship for this order, and re-run priority allocation across all other pending orders with full audit trail.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Select Item Line in Order
            </label>
            <select
              value={selectedSku}
              onChange={(e) => {
                setSelectedSku(e.target.value);
                setDamagedQty(1);
              }}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500"
            >
              {order.items.map((it) => (
                <option key={it.sku} value={it.sku}>
                  {it.sku} - {it.productName} (Allocated: {it.allocatedQty || it.requestedQty})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Damaged / Missing Qty
              </label>
              <input
                type="number"
                min="1"
                max={currentItem ? Math.max(1, currentItem.allocatedQty || currentItem.requestedQty) : 10}
                value={damagedQty}
                onChange={(e) => setDamagedQty(parseInt(e.target.value) || 1)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Current Quarantined Qty
              </label>
              <div className="w-full bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono text-slate-400">
                {product?.damagedQuarantinedQty || 0} units
              </div>
            </div>
          </div>

          {/* Substitution check preview */}
          {product && product.substituteSkus && product.substituteSkus.length > 0 && (
            <div className="p-3 rounded-lg bg-indigo-950/30 border border-indigo-500/20 text-xs text-indigo-300">
              <span className="font-semibold text-indigo-200">Auto-Substitution Available:</span> System will attempt swap with compatible SKU{' '}
              <span className="font-mono font-bold text-white">{product.substituteSkus.join(', ')}</span>.
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition flex items-center gap-1.5 shadow-lg shadow-rose-900/30 disabled:opacity-50"
            >
              <ShieldAlert className="w-4 h-4" />
              {isSubmitting ? 'Quarantining...' : 'Quarantine & Re-allocate'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
