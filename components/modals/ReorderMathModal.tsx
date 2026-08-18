'use client';

import React, { useState } from 'react';
import { Product } from '@/lib/types/warehouse';
import { evaluateProductReorder } from '@/lib/engine/reorder-engine';
import { useWarehouse } from '@/context/WarehouseContext';
import {
  AlertOctagon,
  ArrowDownCircle,
  BarChart3,
  Calculator,
  CheckCircle2,
  Package,
  TrendingUp,
  Truck,
  X,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

interface ReorderMathModalProps {
  product: Product;
  isOpen: boolean;
  onClose: () => void;
}

export function ReorderMathModal({ product, isOpen, onClose }: ReorderMathModalProps) {
  const { state, reorderProduct } = useWarehouse();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customQty, setCustomQty] = useState<number>(product.suggestedReorderQty || 50);

  if (!isOpen) return null;

  const math = evaluateProductReorder(product, state?.orders || []);

  const handlePlaceOrder = async () => {
    setIsSubmitting(true);
    await reorderProduct(product.sku, customQty);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2">
                Statistical Reorder Point & Safety Stock Engine
                {math.isOutOfStock ? (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30 font-semibold flex items-center gap-1">
                    <AlertOctagon className="w-3 h-3" /> Stockout: Orders Blocked
                  </span>
                ) : math.isReorderNow ? (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 font-semibold flex items-center gap-1">
                    <ArrowDownCircle className="w-3 h-3" /> Reorder Point Breached
                  </span>
                ) : (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Healthy Stock Level
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400">
                {product.sku} • {product.name} ({product.category})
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

        {/* Modal Body */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="text-[11px] text-slate-400">Available Stock</div>
              <div className="text-xl font-bold font-mono text-white mt-1">
                {math.availableStock}{' '}
                <span className="text-xs font-normal text-slate-400">{product.unit}</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Physical: {product.currentStock} | Res: {product.reservedStock}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="text-[11px] text-slate-400">Reorder Point (ROP)</div>
              <div className="text-xl font-bold font-mono text-amber-400 mt-1">
                {math.reorderPoint}{' '}
                <span className="text-xs font-normal text-slate-400">{product.unit}</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Lead Demand + Safety Stock
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="text-[11px] text-slate-400">Safety Stock (95% SL)</div>
              <div className="text-xl font-bold font-mono text-indigo-400 mt-1">
                {math.safetyStock}{' '}
                <span className="text-xs font-normal text-slate-400">{product.unit}</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Z=1.645 • σ={math.stdDevDailyUsage}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="text-[11px] text-slate-400">Supplier Lead Time</div>
              <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
                {math.leadTimeDays} <span className="text-xs font-normal text-slate-400">days</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Avg: {math.avgDailyUsage} {product.unit}/day
              </div>
            </div>
          </div>

          {/* Explicit Mathematical Formulas */}
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Statistical Equations (95% Cycle Service Level)
              </span>
              <span className="text-[11px] font-mono text-indigo-400">
                Gaussian Z-Distribution
              </span>
            </div>

            {/* Formula 1: Safety Stock */}
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 font-mono text-xs space-y-1">
              <div className="text-slate-400 font-sans text-[11px] font-medium">
                1. Safety Stock Buffer:
              </div>
              <div className="text-emerald-300 font-semibold">{math.safetyStockFormula}</div>
              <div className="text-[11px] text-slate-400 font-sans">
                Where Z(0.95) = 1.645, σ_d = daily standard deviation ({math.stdDevDailyUsage}), L = lead time ({math.leadTimeDays}d).
              </div>
            </div>

            {/* Formula 2: Reorder Point */}
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 font-mono text-xs space-y-1">
              <div className="text-slate-400 font-sans text-[11px] font-medium">
                2. Reorder Point (ROP):
              </div>
              <div className="text-amber-300 font-semibold">{math.reorderFormula}</div>
              <div className="text-[11px] text-slate-400 font-sans">
                Where d̄ × L = expected consumption during lead time ({math.leadTimeDemand} units) + {math.safetyStock} safety stock buffer.
              </div>
            </div>
          </div>

          {/* 30-Day Historical Daily Usage Chart */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-indigo-400" />
                30-Day Historical Consumption & Mean Line (d̄ = {math.avgDailyUsage})
              </span>
              <span className="text-slate-400">Unit: {product.unit}</span>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={product.historicalDailyUsage || []}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <XAxis
                    dataKey="day"
                    stroke="#64748b"
                    fontSize={10}
                    tickFormatter={(v) => `D${v}`}
                  />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '11px',
                    }}
                    formatter={(value: any) => [`${value} ${product.unit}`, 'Usage']}
                    labelFormatter={(label) => `Day ${label}`}
                  />
                  <ReferenceLine
                    y={math.avgDailyUsage}
                    stroke="#10b981"
                    strokeDasharray="3 3"
                    label={{
                      value: `Avg ${math.avgDailyUsage}`,
                      fill: '#10b981',
                      fontSize: 10,
                      position: 'top',
                    }}
                  />
                  <Bar dataKey="qty" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Blocked Orders Alert if Out of Stock */}
          {math.blockedOrderIds.length > 0 && (
            <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/30 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-red-300">
                <AlertOctagon className="w-4 h-4 text-red-400" />
                {math.blockedOrderIds.length} Pending Orders Blocked by Lack of Stock
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {math.blockedOrderIds.map((id) => (
                  <span
                    key={id}
                    className="px-2.5 py-1 rounded-md bg-red-500/20 text-red-200 border border-red-500/30 text-xs font-mono font-medium"
                  >
                    #{id}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Purchase Order Expedite Box */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-slate-950 to-indigo-950/40 border border-indigo-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-indigo-400" />
                Replenishment Recommendation: {math.suggestedReorderQty} {product.unit}
              </h4>
              <p className="text-xs text-slate-400">
                Covers 30-day operational target ({math.targetStock30Days} units) minus available inventory.
                Estimated cost: ${(customQty * product.unitCost).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="flex items-center border border-slate-700 rounded-lg bg-slate-900 px-3 py-1.5">
                <span className="text-xs text-slate-400 mr-2">Qty:</span>
                <input
                  type="number"
                  min="1"
                  value={customQty}
                  onChange={(e) => setCustomQty(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 bg-transparent text-sm font-mono font-bold text-white focus:outline-none"
                />
              </div>
              <button
                onClick={handlePlaceOrder}
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition flex items-center gap-1.5 shadow-lg shadow-emerald-900/30 disabled:opacity-50"
              >
                {isSubmitting ? 'Placing PO...' : 'Expedite PO'}
              </button>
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
