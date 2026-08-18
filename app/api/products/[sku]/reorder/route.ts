import { NextRequest, NextResponse } from 'next/server';
import { warehouseManager } from '@/lib/engine/state-store';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sku: string }> }
) {
  try {
    const { sku } = await params;
    const body = await req.json();
    const { orderQty, authorizedBy } = body;

    if (!orderQty || orderQty <= 0) {
      return NextResponse.json({ error: 'Valid orderQty is required' }, { status: 400 });
    }

    const result = warehouseManager.reorderProduct(
      sku,
      Number(orderQty),
      authorizedBy || 'Procurement Specialist'
    );

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      product: result.product,
      state: warehouseManager.getState(),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Reorder error' }, { status: 500 });
  }
}
