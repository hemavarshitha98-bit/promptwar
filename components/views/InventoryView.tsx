'use client';

import React, { useState } from 'react';
import { useWarehouse } from '@/context/WarehouseContext';
import { Product, ProductCategory } from '@/lib/types/warehouse';
import { ReorderMathModal } from '../modals/ReorderMathModal';
import {
  AlertOctagon,
  ArrowDownCircle,
  BarChart3,
  Calculator,
  CheckCircle2,
  ExternalLink,
  Filter,
  Package,
  PackageX,
  Search,
  Truck,
} from 'lucide-react';

const CATEGORIES: ('ALL' | ProductCategory)[] = [
  'ALL',
  'Electronics & Robotics',
  'Industrial Machinery & Tools',
  'Safety & PPE',
  'Packaging & Shipping',
  'Automotive & Precision',
];

export function InventoryView() {
  const { state } = useWarehouse();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | ProductCategory>('ALL');
  const [stockStatusFilter, setStockStatusFilter] = useState<'ALL' | 'REORDER' | 'OUT_OF_STOCK' | 'QUARANTINED'>('ALL');
  const [inspectProduct, setInspectProduct] = useState<Product | null>(null);

  if (!state) return null;

  const { products } = state;

  const filteredProducts = products.filter((p: Product) => {
    const matchesSearch =
      p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.zoneId.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory = selectedCategory === 'ALL' || p.category === selectedCategory;

    let matchesStatus = true;
    if (stockStatusFilter === 'REORDER') {
      matchesStatus = p.isReorderNow && !p.isOutOfStock;
    } else if (stockStatusFilter === 'OUT_OF_STOCK') {
      matchesStatus = p.isOutOfStock;
    } else if (stockStatusFilter === 'QUARANTINED') {
      matchesStatus = p.damagedQuarantinedQty > 0;
    }

    return matchesSearch && matchesCategory && matchesStatus;
  });

  const lowStockCount = products.filter((p: Product) => p.isReorderNow).length;
  const outOfStockCount = products.filter((p: Product) => p.isOutOfStock).length;
  const quarantinedCount = products.filter((p: Product) => p.damagedQuarantinedQty > 0).length;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
        <div className="space-y-1">
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2.5">
            <Package className="w-5 h-5 text-indigo-400" />
            <span>Inventory & Stock Monitor</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-mono">
              {products.length} SKUs Catalogued
            </span>
          </h1>
          <p className="text-xs text-slate-400">
            Statistical Safety Stock (95% Service Level), dynamic Reorder Points (ROP), and quarantine isolation tracking.
          </p>
        </div>

        {/* Quick status summary chips */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setStockStatusFilter(stockStatusFilter === 'REORDER' ? 'ALL' : 'REORDER')}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition flex items-center gap-1.5 ${
              stockStatusFilter === 'REORDER'
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <ArrowDownCircle className="w-3.5 h-3.5 text-amber-400" />
            {lowStockCount} Reorder Required
          </button>

          <button
            onClick={() => setStockStatusFilter(stockStatusFilter === 'OUT_OF_STOCK' ? 'ALL' : 'OUT_OF_STOCK')}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition flex items-center gap-1.5 ${
              stockStatusFilter === 'OUT_OF_STOCK'
                ? 'bg-red-500/20 text-red-300 border-red-500/40'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <AlertOctagon className="w-3.5 h-3.5 text-red-400" />
            {outOfStockCount} Out of Stock
          </button>

          <button
            onClick={() => setStockStatusFilter(stockStatusFilter === 'QUARANTINED' ? 'ALL' : 'QUARANTINED')}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition flex items-center gap-1.5 ${
              stockStatusFilter === 'QUARANTINED'
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <PackageX className="w-3.5 h-3.5 text-rose-400" />
            {quarantinedCount} Quarantined Batches
          </button>
        </div>
      </div>

      {/* Category Tabs & Search Bar */}
      <div className="space-y-3">
        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition border ${
                selectedCategory === cat
                  ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40 shadow-sm'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              {cat === 'ALL' ? 'All Categories (42)' : cat}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by SKU, product name, or zone (e.g. ZONE-A)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 text-[11px] uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-5 py-3.5">SKU & Item Name</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Location</th>
                <th className="px-4 py-3.5">Available Stock</th>
                <th className="px-4 py-3.5">Reorder Point (ROP)</th>
                <th className="px-4 py-3.5">Safety Stock</th>
                <th className="px-4 py-3.5">Lead Time</th>
                <th className="px-4 py-3.5">Stock Status</th>
                <th className="px-5 py-3.5 text-right">Statistical Math</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredProducts.map((product: Product) => {
                return (
                  <tr
                    key={product.sku}
                    onClick={() => setInspectProduct(product)}
                    className="hover:bg-slate-800/40 transition cursor-pointer group"
                  >
                    {/* SKU & Name */}
                    <td className="px-5 py-3.5">
                      <div className="font-mono font-bold text-white group-hover:text-indigo-300 transition">
                        {product.sku}
                      </div>
                      <div className="text-slate-300 font-medium truncate max-w-xs mt-0.5">
                        {product.name}
                      </div>
                    </td>

                    {/* Category */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-slate-400">
                      {product.category}
                    </td>

                    {/* Location */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300">
                        {product.zoneId}-{product.aisle}-{product.rack}-{product.bin}
                      </span>
                    </td>

                    {/* Stock Breakdown */}
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono">
                      <div className="font-bold text-base text-white">
                        {product.availableStock}{' '}
                        <span className="text-xs text-slate-400 font-normal">{product.unit}</span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Total: {product.currentStock} | Res: {product.reservedStock}
                      </div>
                      {product.damagedQuarantinedQty > 0 && (
                        <div className="text-[10px] text-rose-400 font-bold mt-0.5">
                          Quarantined: {product.damagedQuarantinedQty} {product.unit}
                        </div>
                      )}
                    </td>

                    {/* Reorder Point */}
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono">
                      <span className="font-bold text-amber-400">
                        {product.reorderPoint} {product.unit}
                      </span>
                    </td>

                    {/* Safety Stock */}
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-indigo-300">
                      {product.safetyStock} {product.unit}
                    </td>

                    {/* Lead Time */}
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-slate-400">
                      {product.leadTimeDays} days
                    </td>

                    {/* Stock Status Badge */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {product.isOutOfStock ? (
                        <span className="px-2.5 py-1 rounded-full bg-red-500/15 text-red-400 border border-red-500/30 text-[10px] font-bold flex items-center gap-1 w-fit">
                          <AlertOctagon className="w-3 h-3" /> Out of Stock
                        </span>
                      ) : product.isReorderNow ? (
                        <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold flex items-center gap-1 w-fit">
                          <ArrowDownCircle className="w-3 h-3" /> Reorder Now
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold flex items-center gap-1 w-fit">
                          <CheckCircle2 className="w-3 h-3" /> Healthy
                        </span>
                      )}
                    </td>

                    {/* Action */}
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectProduct(product);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white border border-slate-700 transition inline-flex items-center gap-1.5"
                      >
                        <Calculator className="w-3.5 h-3.5 text-indigo-400 group-hover:text-white" />
                        <span>Inspect Math</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reorder Math Modal */}
      {inspectProduct && (
        <ReorderMathModal
          product={inspectProduct}
          isOpen={Boolean(inspectProduct)}
          onClose={() => setInspectProduct(null)}
        />
      )}
    </div>
  );
}
