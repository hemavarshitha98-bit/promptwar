import { NextRequest, NextResponse } from 'next/server';
import { warehouseManager } from '@/lib/engine/state-store';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { orderId, sku, damagedQty, reportedBy } = body;

    if (!orderId || !sku || !damagedQty) {
      return NextResponse.json(
        { error: 'orderId, sku, and damagedQty are required' },
        { status: 400 }
      );
    }

    const result = warehouseManager.reportDamagedItem(
      orderId,
      sku,
      Number(damagedQty),
      reportedBy || 'QC Inspector'
    );

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      impact: result.impact,
      state: warehouseManager.getState(),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Exception reporting error' }, { status: 500 });
  }
}
