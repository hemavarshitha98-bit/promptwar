'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  EventLog,
  Order,
  OrderStatus,
  Product,
  ScarcityConflict,
  SimulationState,
  WarehouseState,
} from '@/lib/types/warehouse';

export interface ToastMessage {
  id: string;
  title: string;
  description: string;
  type: 'info' | 'warning' | 'critical' | 'success';
  timestamp: string;
}

interface WarehouseContextType {
  state: WarehouseState | null;
  isLoading: boolean;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedOrderId: string | null;
  setSelectedOrderId: (id: string | null) => void;
  selectedSku: string | null;
  setSelectedSku: (sku: string | null) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  soundEnabled: boolean;
  setSoundEnabled: (val: boolean) => void;
  // Actions
  toggleSimulation: () => Promise<void>;
  setSimulationSpeed: (speed: number) => Promise<void>;
  tickSimulation: (minutes?: number) => Promise<void>;
  resetWarehouse: () => Promise<void>;
  transitionOrder: (orderId: string, targetStatus: OrderStatus, reason?: string) => Promise<boolean>;
  overrideAllocation: (sku: string, allocations: Record<string, number>, reason: string) => Promise<boolean>;
  reportDamagedItem: (orderId: string, sku: string, qty: number) => Promise<boolean>;
  reorderProduct: (sku: string, qty: number) => Promise<boolean>;
  // Demo Triggers
  injectScarcityDemo: () => Promise<void>;
  injectDamagedDemo: () => Promise<void>;
  injectVipRushDemo: () => Promise<void>;
}

const WarehouseContext = createContext<WarehouseContextType | undefined>(undefined);

// Web Audio API simple synth beep for critical warehouse events
function playAlertSound(type: 'critical' | 'warning' | 'success' | 'info') {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'critical') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } else if (type === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08); // E5
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.16); // G5
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    }
  } catch (e) {
    // Ignore audio autoplay restrictions
  }
}

export function WarehouseProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WarehouseState | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedSku, setSelectedSku] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const prevEventsLengthRef = useRef<number>(0);

  const addToast = useCallback(
    (title: string, description: string, type: ToastMessage['type'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const newToast: ToastMessage = {
        id,
        title,
        description,
        type,
        timestamp: new Date().toLocaleTimeString(),
      };
      setToasts((prev) => [newToast, ...prev.slice(0, 7)]);

      if (soundEnabled) {
        playAlertSound(type);
      }

      // Auto dismiss after 6 seconds
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6000);
    },
    [soundEnabled]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (res.ok) {
        const data: WarehouseState = await res.json();
        setState(data);

        // Check if new critical event logs arrived
        if (data.eventLogs && prevEventsLengthRef.current > 0 && data.eventLogs.length > prevEventsLengthRef.current) {
          const newEvent = data.eventLogs[0];
          if (newEvent && (newEvent.severity === 'critical' || newEvent.severity === 'warning')) {
            addToast(newEvent.title, newEvent.description, newEvent.severity);
          }
        }
        prevEventsLengthRef.current = data.eventLogs?.length || 0;
      }
    } catch (e) {
      console.error('Failed to fetch state:', e);
    } finally {
      setIsLoading(false);
    }
  }, [addToast]);

  // Initial load
  useEffect(() => {
    fetchState();
  }, [fetchState]);

  // Simulation loop tick interval
  useEffect(() => {
    if (!state?.simulation.isRunning) return;

    const intervalMs = Math.max(800, 3000 / (state.simulation.speed || 1));
    const timer = setInterval(async () => {
      try {
        const res = await fetch('/api/simulation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'tick', deltaMinutes: 5 }),
        });
        if (res.ok) {
          const resData = await res.json();
          if (resData.state) {
            setState(resData.state);
          }
        }
      } catch (e) {
        console.error('Simulation tick error:', e);
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [state?.simulation.isRunning, state?.simulation.speed]);

  const toggleSimulation = async () => {
    try {
      const res = await fetch('/api/simulation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle' }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) setState(data.state);
        addToast(
          data.simulation.isRunning ? 'Simulation Started' : 'Simulation Paused',
          data.simulation.isRunning ? 'Mock warehouse clock is advancing.' : 'Simulation clock stopped.',
          'info'
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  const setSimulationSpeed = async (speed: number) => {
    try {
      const res = await fetch('/api/simulation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'speed', speed }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) setState(data.state);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const tickSimulation = async (minutes: number = 10) => {
    try {
      const res = await fetch('/api/simulation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'tick', deltaMinutes: minutes }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) setState(data.state);
        addToast(`Advanced +${minutes} Minutes`, `Warehouse clock moved forward.`, 'info');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const resetWarehouse = async () => {
    try {
      const res = await fetch('/api/simulation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) setState(data.state);
        addToast('State Reset', 'Warehouse returned to fresh seed parameters.', 'success');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const transitionOrder = async (
    orderId: string,
    targetStatus: OrderStatus,
    reason?: string
  ): Promise<boolean> => {
    try {
      const res = await fetch(`/api/orders/${orderId}/transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetStatus,
          actor: 'OPERATOR_OVERRIDE',
          actorName: 'Command Center Operator',
          reason: reason || `Manual advance to ${targetStatus}`,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) setState(data.state);
        addToast(
          `Order #${orderId} Advanced`,
          `Moved to stage ${targetStatus.replace(/_/g, ' ')}`,
          targetStatus === 'DISPATCHED' ? 'success' : 'info'
        );
        return true;
      }
      return false;
    } catch (e) {
      console.error(e);
      return false;
    }
  };

  const overrideAllocation = async (
    sku: string,
    allocations: Record<string, number>,
    reason: string
  ): Promise<boolean> => {
    try {
      const res = await fetch('/api/allocation/override', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku,
          orderAllocations: allocations,
          overriddenBy: 'Operations Supervisor',
          reason,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) setState(data.state);
        addToast(
          `Override Applied on ${sku}`,
          `Custom allocation saved with audit log record.`,
          'warning'
        );
        return true;
      }
      return false;
    } catch (e) {
      console.error(e);
      return false;
    }
  };

  const reportDamagedItem = async (
    orderId: string,
    sku: string,
    qty: number
  ): Promise<boolean> => {
    try {
      const res = await fetch('/api/exceptions/damaged', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          sku,
          damagedQty: qty,
          reportedBy: 'QC Lead Station #2',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) setState(data.state);
        addToast(
          `Damaged Item Exception Logged`,
          `${qty}x ${sku} quarantined. Cascading re-allocations computed.`,
          'critical'
        );
        return true;
      }
      return false;
    } catch (e) {
      console.error(e);
      return false;
    }
  };

  const reorderProduct = async (sku: string, qty: number): Promise<boolean> => {
    try {
      const res = await fetch(`/api/products/${sku}/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderQty: qty,
          authorizedBy: 'Fulfillment Operations Lead',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) setState(data.state);
        addToast(
          `Replenishment PO Placed`,
          `Expedited ${qty} units for SKU ${sku}.`,
          'success'
        );
        return true;
      }
      return false;
    } catch (e) {
      console.error(e);
      return false;
    }
  };

  // Demo Scenarios
  const injectScarcityDemo = async () => {
    try {
      const res = await fetch('/api/simulation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'inject-scarcity' }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) setState(data.state);
        setActiveTab('allocation');
        addToast(
          'Demo Scenario Triggered',
          'High-Scarcity Contention on SKU-ELE-003 injected for live review.',
          'critical'
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  const injectDamagedDemo = async () => {
    try {
      const res = await fetch('/api/simulation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'inject-damaged' }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) setState(data.state);
        setActiveTab('kanban');
        addToast(
          'Demo Scenario Triggered',
          'Damaged Batch Exception injected on ORD-9004 with cascading ripple effect.',
          'critical'
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  const injectVipRushDemo = async () => {
    try {
      const res = await fetch('/api/simulation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'inject-vip' }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) setState(data.state);
        setActiveTab('orders');
        addToast(
          'Demo Scenario Triggered',
          `VIP Urgent Rush Order ($9,500) created with 45m SLA deadline!`,
          'critical'
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <WarehouseContext.Provider
      value={{
        state,
        isLoading,
        activeTab,
        setActiveTab,
        selectedOrderId,
        setSelectedOrderId,
        selectedSku,
        setSelectedSku,
        toasts,
        dismissToast,
        soundEnabled,
        setSoundEnabled,
        toggleSimulation,
        setSimulationSpeed,
        tickSimulation,
        resetWarehouse,
        transitionOrder,
        overrideAllocation,
        reportDamagedItem,
        reorderProduct,
        injectScarcityDemo,
        injectDamagedDemo,
        injectVipRushDemo,
      }}
    >
      {children}
    </WarehouseContext.Provider>
  );
}

export function useWarehouse() {
  const context = useContext(WarehouseContext);
  if (!context) {
    throw new Error('useWarehouse must be used within a WarehouseProvider');
  }
  return context;
}
