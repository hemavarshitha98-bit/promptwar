'use client';

import React from 'react';
import { useWarehouse } from '@/context/WarehouseContext';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';

export function ToastContainer() {
  const { toasts, dismissToast } = useWarehouse();

  if (!toasts || toasts.length === 0) return null;

  const typeConfig = {
    critical: {
      bg: 'bg-slate-900/95 border-red-500/40 text-red-100 shadow-red-950/40',
      icon: AlertOctagon,
      iconColor: 'text-red-400',
    },
    warning: {
      bg: 'bg-slate-900/95 border-amber-500/40 text-amber-100 shadow-amber-950/40',
      icon: AlertTriangle,
      iconColor: 'text-amber-400',
    },
    success: {
      bg: 'bg-slate-900/95 border-emerald-500/40 text-emerald-100 shadow-emerald-950/40',
      icon: CheckCircle2,
      iconColor: 'text-emerald-400',
    },
    info: {
      bg: 'bg-slate-900/95 border-indigo-500/40 text-indigo-100 shadow-indigo-950/40',
      icon: Info,
      iconColor: 'text-indigo-400',
    },
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const config = typeConfig[toast.type] || typeConfig.info;
        const Icon = config.icon;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto p-4 rounded-xl border shadow-xl backdrop-blur-md flex items-start justify-between gap-3 transition transform animate-in slide-in-from-bottom-3 duration-200 ${config.bg}`}
          >
            <div className="flex items-start gap-2.5">
              <Icon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${config.iconColor}`} />
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  {toast.title}
                  <span className="text-[10px] text-slate-400 font-mono font-normal">
                    {toast.timestamp}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{toast.description}</p>
              </div>
            </div>

            <button
              onClick={() => dismissToast(toast.id)}
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
