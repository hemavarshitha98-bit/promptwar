import { NextRequest, NextResponse } from 'next/server';
import { warehouseManager } from '@/lib/engine/state-store';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, speed, deltaMinutes } = body;

    switch (action) {
      case 'toggle': {
        const isRunning = body.isRunning !== undefined ? Boolean(body.isRunning) : undefined;
        const simulation = warehouseManager.toggleSimulation(isRunning);
        return NextResponse.json({ success: true, simulation, state: warehouseManager.getState() });
      }
      case 'speed': {
        const simulation = warehouseManager.setSimulationSpeed(Number(speed) || 1);
        return NextResponse.json({ success: true, simulation, state: warehouseManager.getState() });
      }
      case 'tick': {
        const state = warehouseManager.tick(Number(deltaMinutes) || 5);
        return NextResponse.json({ success: true, state });
      }
      case 'reset': {
        const state = warehouseManager.resetState();
        return NextResponse.json({ success: true, state });
      }
      case 'inject-scarcity': {
        const conflict = warehouseManager.injectScarcityConflict();
        return NextResponse.json({
          success: true,
          conflict,
          state: warehouseManager.getState(),
          message: 'High-Scarcity Contention scenario injected on SKU-ELE-003.',
        });
      }
      case 'inject-damaged': {
        const impact = warehouseManager.injectDamagedItemException();
        return NextResponse.json({
          success: true,
          impact,
          state: warehouseManager.getState(),
          message: 'Damaged item exception injected on ORD-9004 with cascading re-allocation.',
        });
      }
      case 'inject-vip': {
        const order = warehouseManager.injectVipRushOrder();
        return NextResponse.json({
          success: true,
          order,
          state: warehouseManager.getState(),
          message: `VIP Rush Order #${order.id} ($${order.orderValue.toLocaleString()}) injected!`,
        });
      }
      default:
        return NextResponse.json({ error: `Unknown simulation action: ${action}` }, { status: 400 });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Simulation error' }, { status: 500 });
  }
}
