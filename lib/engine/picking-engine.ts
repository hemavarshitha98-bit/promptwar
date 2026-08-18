import {
  Order,
  PickBatch,
  PickRouteStep,
  Product,
  StaffPicker,
  WarehouseBin,
  WarehouseZone,
} from '@/lib/types/warehouse';

/**
 * Groups allocated order items into multi-order zone batches to minimize picker travel distance.
 */
export function generateZonePickBatches(
  orders: Order[],
  products: Map<string, Product>,
  bins: Map<string, WarehouseBin>,
  pickers: StaffPicker[],
  zones: WarehouseZone[]
): PickBatch[] {
  // Find orders currently ready for picking or actively picking
  const pickableOrders = orders.filter(
    (o) => o.status === 'PICKING' || (o.status === 'ALLOCATED' && o.allocationStatus !== 'BACKORDERED')
  );

  const zoneItemsMap = new Map<string, { orderId: string; sku: string; qty: number }[]>();

  for (const order of pickableOrders) {
    for (const item of order.items) {
      if (item.status === 'ALLOCATED_FULL' || item.status === 'ALLOCATED_PARTIAL' || item.status === 'SUBSTITUTED') {
        const activeSku = item.substitutedSku || item.sku;
        const product = products.get(activeSku);
        if (product) {
          const zoneId = product.zoneId || 'ZONE-A';
          if (!zoneItemsMap.has(zoneId)) {
            zoneItemsMap.set(zoneId, []);
          }
          const allocatedQty = item.allocatedQty || item.requestedQty;
          zoneItemsMap.get(zoneId)!.push({
            orderId: order.id,
            sku: activeSku,
            qty: allocatedQty,
          });
        }
      }
    }
  }

  const batches: PickBatch[] = [];

  zoneItemsMap.forEach((items, zoneId) => {
    // Generate route steps sorted by bin pickSequence
    const steps: PickRouteStep[] = [];
    let seq = 1;

    // Deduplicate and aggregate items per bin for shortest route
    const binMap = new Map<string, { skus: { sku: string; qty: number; orderId: string }[] }>();

    for (const it of items) {
      const prod = products.get(it.sku);
      const binId = prod ? `${prod.zoneId}-${prod.aisle}-${prod.rack}-${prod.bin}` : `${zoneId}-A1-R1-B1`;
      if (!binMap.has(binId)) {
        binMap.set(binId, { skus: [] });
      }
      binMap.get(binId)!.skus.push(it);
    }

    // Sort bins by pick sequence
    const sortedBinEntries = Array.from(binMap.entries()).sort(([binIdA], [binIdB]) => {
      const binA = bins.get(binIdA);
      const binB = bins.get(binIdB);
      return (binA?.pickSequence || 99) - (binB?.pickSequence || 99);
    });

    for (const [binId, binData] of sortedBinEntries) {
      const binInfo = bins.get(binId);
      for (const skuItem of binData.skus) {
        const prod = products.get(skuItem.sku);
        steps.push({
          sequence: seq++,
          binId,
          zoneId,
          aisle: prod?.aisle || 'A1',
          rack: prod?.rack || 'R1',
          bin: prod?.bin || 'B1',
          sku: skuItem.sku,
          productName: prod?.name || skuItem.sku,
          qty: skuItem.qty,
          orderId: skuItem.orderId,
          xCoord: binInfo?.xCoord || 25,
          yCoord: binInfo?.yCoord || 30,
          isCompleted: false,
        });
      }
    }

    const uniqueOrderIds = Array.from(new Set(items.map((i) => i.orderId)));
    const totalItems = steps.reduce((sum, s) => sum + s.qty, 0);

    // Estimate minutes: 1 min per unique bin + 0.2 min per item + 2 mins travel
    const uniqueBinsCount = new Set(steps.map((s) => s.binId)).size;
    const estimatedMinutes = Math.max(
      3,
      Math.round(uniqueBinsCount * 1.2 + totalItems * 0.25 + 2)
    );

    // Assign available picker for this zone
    const assignedPicker = pickers.find(
      (p) => p.zoneAssigned === zoneId && (p.status === 'PICKING' || p.status === 'IDLE')
    ) || pickers[0];

    batches.push({
      batchId: `BATCH-${zoneId}-${uniqueOrderIds.length}ORD`,
      zoneId,
      orderIds: uniqueOrderIds,
      steps,
      assignedPickerId: assignedPicker?.id,
      totalItems,
      estimatedMinutes,
      status: 'IN_PROGRESS',
    });
  });

  return batches;
}

/**
 * Detects congestion in warehouse aisles when multiple pick batches or pickers overlap.
 */
export function detectAisleCongestion(
  batches: PickBatch[],
  zones: WarehouseZone[]
): { zoneId: string; aisle: string; activePickers: number; isCongested: boolean }[] {
  const aisleOccupancy = new Map<string, Set<string>>();

  for (const batch of batches) {
    for (const step of batch.steps) {
      const key = `${step.zoneId}::${step.aisle}`;
      if (!aisleOccupancy.has(key)) {
        aisleOccupancy.set(key, new Set());
      }
      if (batch.assignedPickerId) {
        aisleOccupancy.get(key)!.add(batch.assignedPickerId);
      }
    }
  }

  const results: { zoneId: string; aisle: string; activePickers: number; isCongested: boolean }[] = [];

  aisleOccupancy.forEach((pickerSet, key) => {
    const [zoneId, aisle] = key.split('::');
    const count = pickerSet.size;
    results.push({
      zoneId,
      aisle,
      activePickers: count,
      isCongested: count >= 2, // Congested if 2+ pickers concurrently in same aisle
    });
  });

  return results;
}
