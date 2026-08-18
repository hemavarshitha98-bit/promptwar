import { NextRequest, NextResponse } from 'next/server';
import { warehouseManager } from '@/lib/engine/state-store';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { targetStatus, actor, actorName, reason } = body;

    if (!targetStatus) {
      return NextResponse.json({ error: 'targetStatus is required' }, { status: 400 });
    }

    const result = warehouseManager.transitionOrder(
      id,
      targetStatus,
      actor || 'OPERATOR_OVERRIDE',
      actorName || 'Warehouse Dispatch Operator',
      reason || `Advanced order #${id} to ${targetStatus}`
    );

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      order: result.order,
      state: warehouseManager.getState(),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Transition error' }, { status: 500 });
  }
}
