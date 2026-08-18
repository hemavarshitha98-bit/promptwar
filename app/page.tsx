'use client';

import React from 'react';
import { useWarehouse } from '@/context/WarehouseContext';
import { DashboardView } from '@/components/views/DashboardView';
import { OrdersView } from '@/components/views/OrdersView';
import { InventoryView } from '@/components/views/InventoryView';
import { AllocationArenaView } from '@/components/views/AllocationArenaView';
import { KanbanView } from '@/components/views/KanbanView';
import { AnalyticsView } from '@/components/views/AnalyticsView';
import { DecisionLogView } from '@/components/views/DecisionLogView';
import { Loader2, Package } from 'lucide-react';

export default function HomePage() {
  const { state, isLoading, activeTab } = useWarehouse();

  if (isLoading || !state) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center animate-pulse">
          <Package className="w-6 h-6 text-indigo-400" />
        </div>
        <div className="space-y-1 text-center">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
            Initializing FlowDock Decision Engine...
          </div>
          <p className="text-xs text-slate-400">
            Seeding 42 SKUs, computing batch priority normalizations, and scanning warehouse zones.
          </p>
        </div>
      </div>
    );
  }

  switch (activeTab) {
    case 'dashboard':
      return <DashboardView />;
    case 'orders':
      return <OrdersView />;
    case 'inventory':
      return <InventoryView />;
    case 'allocation':
      return <AllocationArenaView />;
    case 'kanban':
      return <KanbanView />;
    case 'analytics':
      return <AnalyticsView />;
    case 'decisions':
      return <DecisionLogView />;
    default:
      return <DashboardView />;
  }
}
