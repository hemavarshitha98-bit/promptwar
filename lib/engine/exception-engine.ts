import {
  EventLog,
  Order,
  Product,
} from '@/lib/types/warehouse';
import { solveScarceAllocation } from './allocation-engine';

export interface DamagedItemImpactResult {
  updatedProducts: Product[];
  updatedOrders: Order[];
  affectedOrderIds: string[];
  cascadingChanges: {
    orderId: string;
    previousStatus: string;
    newStatus: string;
    detail: string;
  }[];
  eventLogs: EventLog[];
}

/**
 * Handles damaged or missing item reports during Packing or Quality Check stages.
 * Quarantines stock, triggers auto-substitution/partial allocation, and evaluates cascading ripple impacts.
 */
export function handleDamagedItemException(
  targetOrderId: string,
  targetSku: string,
  damagedQty: number,
  reportedBy: string,
  products: Product[],
  orders: Order[],
  simulatedTime: string
): DamagedItemImpactResult {
  const timestamp = new Date().toISOString();
  const eventLogs: EventLog[] = [];
  const cascadingChanges: {
    orderId: string;
    previousStatus: string;
    newStatus: string;
    detail: string;
  }[] = [];
  const affectedOrderIds: string[] = [targetOrderId];

  // 1. Update Product Stock (quarantine the damaged units)
  const productMap = new Map(products.map((p) => [p.sku, { ...p }]));
  const targetProduct = productMap.get(targetSku);

  if (targetProduct) {
    targetProduct.currentStock = Math.max(0, targetProduct.currentStock - damagedQty);
    targetProduct.damagedQuarantinedQty = (targetProduct.damagedQuarantinedQty || 0) + damagedQty;
    targetProduct.availableStock = Math.max(0, targetProduct.currentStock - targetProduct.reservedStock);
  }

  // 2. Adjust target order
  const updatedOrders: Order[] = orders.map((ord) => {
    if (ord.id === targetOrderId) {
      const updatedItems = ord.items.map((it) => {
        if (it.sku === targetSku) {
          // Check for possible substitute
          let subSku: string | undefined;
          if (targetProduct && targetProduct.substituteSkus?.length > 0) {
            for (const candidateSub of targetProduct.substituteSkus) {
              const subProd = productMap.get(candidateSub);
              if (subProd && subProd.availableStock >= damagedQty) {
                subSku = candidateSub;
                subProd.reservedStock += damagedQty;
                subProd.availableStock = Math.max(0, subProd.currentStock - subProd.reservedStock);
                break;
              }
            }
          }

          if (subSku) {
            cascadingChanges.push({
              orderId: ord.id,
              previousStatus: ord.status,
              newStatus: ord.status,
              detail: `Auto-substituted damaged SKU ${targetSku} with ${subSku} (${damagedQty} units)`,
            });
            return {
              ...it,
              status: 'SUBSTITUTED' as const,
              substitutedSku: subSku,
              substitutionReason: `Damaged item replaced by compatible SKU ${subSku}`,
            };
          } else {
            const newAllocQty = Math.max(0, it.allocatedQty - damagedQty);
            const isPartial = newAllocQty > 0;
            cascadingChanges.push({
              orderId: ord.id,
              previousStatus: ord.status,
              newStatus: isPartial ? 'ALLOCATED' : 'ALLOCATED',
              detail: isPartial
                ? `Damaged units removed. Allocation downgraded to Partial (${newAllocQty}/${it.requestedQty}).`
                : `Damaged units removed. All requested units backordered.`,
            });
            return {
              ...it,
              allocatedQty: newAllocQty,
              status: isPartial ? ('ALLOCATED_PARTIAL' as const) : ('BACKORDERED' as const),
            };
          }
        }
        return it;
      });

      const hasBackorders = updatedItems.some((i) => i.status === 'BACKORDERED');
      const hasPartials = updatedItems.some((i) => i.status === 'ALLOCATED_PARTIAL');
      const allocStatus = hasBackorders && !hasPartials ? 'BACKORDERED' : hasPartials ? 'PARTIAL' : ord.allocationStatus;

      const updatedTimeline = [
        ...ord.timeline,
        {
          id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          timestamp,
          simulatedTime,
          fromStatus: ord.status,
          toStatus: ord.status,
          actor: 'QC_INSPECTOR' as const,
          actorName: reportedBy,
          reason: `EXCEPTIONAL EVENT: ${damagedQty}x ${targetSku} flagged damaged in QC. Stock quarantined and order re-evaluated.`,
        },
      ];

      return {
        ...ord,
        items: updatedItems,
        allocationStatus: allocStatus,
        timeline: updatedTimeline,
      };
    }
    return ord;
  });

  // 3. Evaluate cascading impacts across all other pending orders requesting this SKU
  if (targetProduct) {
    const activeScarcity = solveScarceAllocation(
      targetProduct,
      productMap,
      updatedOrders,
      simulatedTime
    );

    if (activeScarcity) {
      for (const rec of activeScarcity.competingOrders) {
        if (rec.orderId !== targetOrderId && (rec.action === 'PARTIAL_SHIP' || rec.action === 'HOLD_FOR_FULL' || rec.action === 'SUBSTITUTE')) {
          if (!affectedOrderIds.includes(rec.orderId)) {
            affectedOrderIds.push(rec.orderId);
          }
          cascadingChanges.push({
            orderId: rec.orderId,
            previousStatus: 'ALLOCATED_FULL',
            newStatus: rec.action === 'PARTIAL_SHIP' ? 'PARTIAL_SHIP' : 'BACKORDERED_HOLD',
            detail: `Cascading Impact: Stock reduced by ${damagedQty}. Order shifted to ${rec.action} (${rec.reason})`,
          });
        }
      }
    }
  }

  // 4. Create primary exception event log
  eventLogs.push({
    id: `LOG-EXC-${Date.now()}`,
    timestamp,
    simulatedTime,
    type: 'DAMAGED_ITEM_EXCEPTION',
    severity: 'critical',
    title: `Damaged Item Exception on ${targetSku}`,
    description: `${reportedBy} quarantined ${damagedQty} units of ${targetSku} (${targetProduct?.name || 'Item'}) during inspection.`,
    decisionReason: `Immediate stock decrement (-${damagedQty}), safety quarantine applied, cascading re-allocation triggered.`,
    orderId: targetOrderId,
    sku: targetSku,
    actor: reportedBy,
    metricsSnapshot: {
      damagedQty,
      remainingAvailable: targetProduct?.availableStock,
      quarantinedTotal: targetProduct?.damagedQuarantinedQty,
    },
  });

  // 5. Create cascading impact log if other orders were affected
  if (cascadingChanges.length > 1) {
    eventLogs.push({
      id: `LOG-CASCADE-${Date.now()}`,
      timestamp,
      simulatedTime,
      type: 'CASCADING_IMPACT',
      severity: 'warning',
      title: `Cascading Exception Impact: ${cascadingChanges.length - 1} Other Orders Re-evaluated`,
      description: `Stock drop on ${targetSku} rippled across ${cascadingChanges.length - 1} downstream orders: ${cascadingChanges
        .filter((c) => c.orderId !== targetOrderId)
        .map((c) => `#${c.orderId} (${c.newStatus})`)
        .join(', ')}.`,
      decisionReason: `Greedy priority re-allocation enforced with starvation protections.`,
      sku: targetSku,
      actor: 'SYSTEM_DECISION_ENGINE',
      metricsSnapshot: {
        affectedOrdersCount: affectedOrderIds.length,
      },
    });
  }

  return {
    updatedProducts: Array.from(productMap.values()),
    updatedOrders,
    affectedOrderIds,
    cascadingChanges,
    eventLogs,
  };
}
