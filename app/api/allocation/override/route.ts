import { NextRequest, NextResponse } from 'next/server';
import { warehouseManager } from '@/lib/engine/state-store';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { sku, orderAllocations, overriddenBy, reason } = body;

    if (!sku || !orderAllocations) {
      return NextResponse.json(
        { error: 'sku and orderAllocations map are required' },
        { status: 400 }
      );
    }

    const result = warehouseManager.overrideAllocation(
      sku,
      orderAllocations,
      overriddenBy || 'Operations Lead',
      reason || 'Manual priority override per client SLA SLA escalation'
    );

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      conflict: result.conflict,
      state: warehouseManager.getState(),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Override error' }, { status: 500 });
  }
}
