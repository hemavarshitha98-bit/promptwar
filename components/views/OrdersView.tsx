'use client';

import React, { useState } from 'react';
import { useWarehouse } from '@/context/WarehouseContext';
import { CustomerTier, Order, OrderItem, OrderStatus, PriorityTier } from '@/lib/types/warehouse';
import { PriorityExplainModal } from '../modals/PriorityExplainModal';
import { OrderTimelineDrawer } from '../modals/OrderTimelineDrawer';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Clock,
  ExternalLink,
  Filter,
  Package,
  Search,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';

export function OrdersView() {
  const { state, transitionOrder, injectVipRushDemo } = useWarehouse();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [explainOrder, setExplainOrder] = useState<Order | null>(null);

  if (!state) return null;

  const { orders } = state;

  const filteredOrders = orders.filter((order: Order) => {
    const matchesSearch =
      order.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.items.some((i: OrderItem) => i.sku.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || order.status === statusFilter;
    const matchesPriority = priorityFilter === 'ALL' || order.priorityBreakdown?.tier === priorityFilter;
    const matchesTier = tierFilter === 'ALL' || order.customerTier === tierFilter;

    return matchesSearch && matchesStatus && matchesPriority && matchesTier;
  });

  // Sort by priorityScore descending by default
  const sortedOrders = [...filteredOrders].sort((a: Order, b: Order) => (b.priorityScore || 0) - (a.priorityScore || 0));

  const tierColors: Record<PriorityTier, string> = {
    Critical: 'bg-red-500/15 text-red-400 border-red-500/30',
    High: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    Medium: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    Low: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  };

  const custTierColors: Record<CustomerTier, string> = {
    VIP: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Standard: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    New: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  };

  const statusColors: Record<OrderStatus, string> = {
    ORDER_CREATED: 'bg-slate-800 text-slate-300 border-slate-700',
    PRIORITY_ASSIGNED: 'bg-indigo-950/60 text-indigo-300 border-indigo-500/30',
    INVENTORY_CHECKED: 'bg-cyan-950/60 text-cyan-300 border-cyan-500/30',
    ALLOCATED: 'bg-blue-950/60 text-blue-300 border-blue-500/30',
    PICKING: 'bg-purple-950/60 text-purple-300 border-purple-500/30',
    PACKING: 'bg-amber-950/60 text-amber-300 border-amber-500/30',
    QUALITY_CHECK: 'bg-orange-950/60 text-orange-300 border-orange-500/30',
    DISPATCHED: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30',
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
        <div className="space-y-1">
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2.5">
            <Boxes className="w-5 h-5 text-indigo-400" />
            <span>Order Management & Priority Matrix</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-mono">
              {filteredOrders.length} Orders
            </span>
          </h1>
          <p className="text-xs text-slate-400">
            Computed multi-factor priority scores, live state machine tracking, and explainable allocation reasoning.
          </p>
        </div>

        <button
          onClick={injectVipRushDemo}
          className="px-4 py-2 text-xs font-bold rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white transition flex items-center gap-2 shadow-lg shadow-cyan-950/50"
        >
          <Zap className="w-4 h-4 text-amber-300" />
          Ingest Rush VIP Order ($9,500)
        </button>
      </div>

      {/* Filter Controls Bar */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        {/* Search */}
        <div className="relative min-w-[240px] flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Order ID, Customer, or SKU..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 font-medium">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="ORDER_CREATED">Order Created</option>
            <option value="PRIORITY_ASSIGNED">Priority Assigned</option>
            <option value="INVENTORY_CHECKED">Inventory Checked</option>
            <option value="ALLOCATED">Allocated</option>
            <option value="PICKING">Picking</option>
            <option value="PACKING">Packing</option>
            <option value="QUALITY_CHECK">Quality Check</option>
            <option value="DISPATCHED">Dispatched</option>
          </select>
        </div>

        {/* Priority Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 font-medium">Priority:</span>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Tiers</option>
            <option value="Critical">Critical (≥0.80)</option>
            <option value="High">High (0.60–0.79)</option>
            <option value="Medium">Medium (0.40–0.59)</option>
            <option value="Low">Low (&lt;0.40)</option>
          </select>
        </div>

        {/* Customer Tier Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 font-medium">Customer:</span>
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Tiers</option>
            <option value="VIP">VIP (Weight 1.0)</option>
            <option value="Standard">Standard (Weight 0.6)</option>
            <option value="New">New (Weight 0.4)</option>
          </select>
        </div>
      </div>

      {/* Orders Matrix Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 text-[11px] uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-5 py-3.5">Order ID</th>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5">Computed Priority</th>
                <th className="px-4 py-3.5">Value & Penalty</th>
                <th className="px-4 py-3.5">Promised SLA</th>
                <th className="px-4 py-3.5">Workflow Status</th>
                <th className="px-4 py-3.5">Items</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {sortedOrders.map((order) => {
                const isOverdue = order.priorityBreakdown?.isOverdue;
                const hoursRemaining = order.priorityBreakdown?.hoursUntilSla ?? 0;

                return (
                  <tr
                    key={order.id}
                    className="hover:bg-slate-800/40 transition cursor-pointer group"
                    onClick={() => setSelectedOrder(order)}
                  >
                    {/* Order ID */}
                    <td className="px-5 py-3.5 font-mono font-bold text-white whitespace-nowrap">
                      #{order.id}
                    </td>

                    {/* Customer */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="font-semibold text-white">{order.customerName}</div>
                      <span
                        className={`text-[10px] px-2 py-0.2 rounded-full font-semibold border inline-block mt-0.5 ${
                          custTierColors[order.customerTier]
                        }`}
                      >
                        {order.customerTier}
                      </span>
                    </td>

                    {/* Computed Priority Badge */}
                    <td
                      className="px-4 py-3.5 whitespace-nowrap"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExplainOrder(order);
                      }}
                    >
                      <div
                        className={`px-2.5 py-1 rounded-lg border font-mono font-bold inline-flex items-center gap-1.5 transition hover:scale-105 ${
                          tierColors[order.priorityBreakdown?.tier || 'Low']
                        }`}
                        title="Click to view full mathematical formula breakdown"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>
                          {order.priorityScore?.toFixed(2)} ({order.priorityBreakdown?.tier})
                        </span>
                        <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                      </div>
                      {order.priorityBreakdown?.starvationEscalated && (
                        <div className="text-[10px] text-amber-400 font-semibold mt-0.5">
                          ⭐ Starvation Boost (+0.20)
                        </div>
                      )}
                    </td>

                    {/* Value & Penalty */}
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono">
                      <div className="font-bold text-emerald-400">
                        ${order.orderValue.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-rose-400">
                        Risk: ${order.penaltyRisk.toLocaleString()}
                      </div>
                    </td>

                    {/* Promised SLA */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div
                        className={`flex items-center gap-1.5 font-mono font-semibold ${
                          isOverdue
                            ? 'text-red-400'
                            : hoursRemaining <= 2
                            ? 'text-amber-400'
                            : 'text-slate-300'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {isOverdue
                            ? 'OVERDUE'
                            : `${hoursRemaining.toFixed(1)}h left`}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {new Date(order.promisedShipDate).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </td>

                    {/* Workflow Status */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                          statusColors[order.status]
                        }`}
                      >
                        {order.status.replace(/_/g, ' ')}
                      </span>
                    </td>

                    {/* Items line summary */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="font-mono text-slate-300">
                        {order.items.length} SKUs (
                        {order.items.reduce((s: number, i: OrderItem) => s + i.requestedQty, 0)} units)
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrder(order);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition inline-flex items-center gap-1"
                      >
                        <span>Audit Timeline</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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

      {selectedOrder && (
        <OrderTimelineDrawer
          order={selectedOrder}
          isOpen={Boolean(selectedOrder)}
          onClose={() => setSelectedOrder(null)}
        />
      )}
    </div>
  );
}
