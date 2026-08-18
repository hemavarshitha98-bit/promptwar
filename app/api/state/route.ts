import { NextResponse } from 'next/server';
import { warehouseManager } from '@/lib/engine/state-store';

export async function GET() {
  const state = warehouseManager.getState();
  return NextResponse.json(state);
}

export async function POST() {
  const state = warehouseManager.resetState();
  return NextResponse.json({ success: true, state });
}
