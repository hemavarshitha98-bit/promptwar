'use client';

import React from 'react';
import { useWarehouse } from '@/context/WarehouseContext';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Boxes,
  CheckCircle2,
  Clock,
  Layers,
  LayoutDashboard,
  Package,
  Route,
  ShieldAlert,
  Sliders,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';

import { Order, Product, WarehouseZone } from '@/lib/types/warehouse';

export function Sidebar() {
  const { state, activeTab, setActiveTab } = useWarehouse();

  const ordersCount = state?.orders?.filter((o: Order) => o.status !== 'DISPATCHED')?.length ?? 0;
  const criticalOrdersCount =
    state?.orders?.filter(
      (o: Order) =>
        (o.priorityBreakdown?.tier === 'Critical' || o.priorityBreakdown?.isOverdue) &&
        o.status !== 'DISPATCHED'
    )?.length ?? 0;

  const lowStockCount =
    state?.products?.filter((p: Product) => p.isReorderNow || p.isOutOfStock)?.length ?? 0;
  const scarcityCount = state?.scarcityConflicts?.length ?? 0;
  const decisionsCount = state?.eventLogs?.length ?? 0;

  const navItems = [
    {
      id: 'dashboard',
      label: 'Command Center',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'orders',
      label: 'Order Management',
      icon: Boxes,
      badge: criticalOrdersCount > 0 ? `${criticalOrdersCount} Critical` : `${ordersCount}`,
      badgeColor: criticalOrdersCount > 0 ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-slate-800 text-slate-300',
    },
    {
      id: 'inventory',
      label: 'Inventory & Stock Monitor',
      icon: Package,
      badge: lowStockCount > 0 ? `${lowStockCount} Low` : null,
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    },
    {
      id: 'allocation',
      label: 'Allocation & Scarcity Arena',
      icon: Sliders,
      badge: scarcityCount > 0 ? `${scarcityCount} Conflicts` : null,
      badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30 animate-pulse',
    },
    {
      id: 'kanban',
      label: 'Picking & Packing Hub',
      icon: Layers,
      badge: null,
    },
    {
      id: 'analytics',
      label: 'Operational Analytics',
      icon: BarChart3,
      badge: null,
    },
    {
      id: 'decisions',
      label: 'Decision Audit Trail',
      icon: Activity,
      badge: `${decisionsCount}`,
      badgeColor: 'bg-slate-800 text-slate-400',
    },
  ];

  return (
    <aside className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col justify-between p-4 text-slate-300 select-none">
      <div className="space-y-6">
        {/* Navigation items */}
        <div className="space-y-1">
          <div className="px-3 py-1 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
            Operations Console
          </div>
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                  isActive
                    ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30 shadow-md shadow-indigo-950/50'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <item.icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-indigo-400' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold border ${
                      item.badgeColor || 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Warehouse Zone Radar */}
        <div className="space-y-2 pt-2 border-t border-slate-800/80">
          <div className="px-3 text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center justify-between">
            <span>Zone Congestion Radar</span>
            <Route className="w-3 h-3 text-slate-400" />
          </div>

          <div className="space-y-1.5 px-1">
            {state?.zones?.map((zone: WarehouseZone) => (
              <div
                key={zone.id}
                className="p-2 rounded-lg bg-slate-900/60 border border-slate-800/80 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2">
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: zone.color }}
                  />
                  <span className="font-medium text-slate-300">{zone.id}</span>
                </div>
                {zone.isCongested ? (
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-2.5 h-2.5" /> Congested
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 font-mono">
                    {zone.totalBins} Bins
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Metrics Card */}
      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2 mt-4">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-400 flex items-center gap-1">
            <Truck className="w-3.5 h-3.5 text-emerald-400" /> Dispatched Today
          </span>
          <span className="font-mono font-bold text-white">
            {state?.simulation.totalDispatchesToday || 0}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-400 flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> SLA Breaches
          </span>
          <span className="font-mono font-bold text-rose-400">
            {state?.simulation.slaBreachesToday || 0}
          </span>
        </div>
        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full"
            style={{ width: `${Math.min(100, Math.max(10, ((state?.simulation.totalDispatchesToday || 2) / 10) * 100))}%` }}
          />
        </div>
      </div>
    </aside>
  );
}
