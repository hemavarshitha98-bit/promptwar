import {
  Order,
  Product,
  ScarcityConflict,
  ScarcityRecommendation,
} from '@/lib/types/warehouse';

export const PARTIAL_SHIPMENT_MIN_RATIO = 0.70; // 70% threshold

export interface AllocationPlanResult {
  sku: string;
  availableStock: number;
  totalRequested: number;
  recommendations: ScarcityRecommendation[];
  hasConflict: boolean;
  explanation: string;
}

/**
 * Solves scarce inventory allocation for a single SKU across competing pending orders.
 */
export function solveScarceAllocation(
  product: Product,
  allProducts: Map<string, Product>,
  competingOrders: Order[],
  simulatedTime: string,
  overrides?: Record<string, number>
): ScarcityConflict | null {
  // Find all item requests for this SKU
  const activeRequests: { order: Order; requestedQty: number }[] = [];

  for (const order of competingOrders) {
    if (order.status === 'DISPATCHED') continue;
    const item = order.items.find((i) => i.sku === product.sku);
    if (item && item.status !== 'ALLOCATED_FULL') {
      activeRequests.push({
        order,
        requestedQty: item.requestedQty,
      });
    }
  }

  const totalRequested = activeRequests.reduce((sum, r) => sum + r.requestedQty, 0);
  const availableStock = Math.max(0, product.currentStock - product.reservedStock);

  // If no contention or no requests, return null
  if (totalRequested <= availableStock || activeRequests.length === 0) {
    return null;
  }

  const deficit = totalRequested - availableStock;

  // Starvation guard check: prioritize orders waiting > 4 hours with SLA < 8 hours
  const candidateList = [...activeRequests].map((req) => {
    const isStarvationGuarded =
      (req.order.priorityBreakdown?.starvationHoursWaiting || 0) >= 4 &&
      (req.order.priorityBreakdown?.hoursUntilSla || 24) <= 8;

    return {
      ...req,
      effectivePriority: isStarvationGuarded
        ? req.order.priorityScore + 0.25
        : req.order.priorityScore,
      isStarvationGuarded,
    };
  });

  // Sort by effective priority descending
  candidateList.sort((a, b) => b.effectivePriority - a.effectivePriority);

  // Check substitution availability in catalogue
  let bestSubstituteSku: string | undefined;
  let substituteStock = 0;
  for (const subSku of product.substituteSkus || []) {
    const subProduct = allProducts.get(subSku);
    if (subProduct) {
      const subAvail = Math.max(0, subProduct.currentStock - subProduct.reservedStock);
      if (subAvail > substituteStock) {
        substituteStock = subAvail;
        bestSubstituteSku = subSku;
      }
    }
  }

  let remainingUnits = availableStock;
  const recommendations: ScarcityRecommendation[] = [];

  for (const candidate of candidateList) {
    const { order, requestedQty, isStarvationGuarded } = candidate;

    // Check if operator manual override is present
    if (overrides && overrides[order.id] !== undefined) {
      const customQty = overrides[order.id];
      recommendations.push({
        orderId: order.id,
        customerName: order.customerName,
        customerTier: order.customerTier,
        requestedQty,
        recommendedQty: customQty,
        action: customQty === requestedQty ? 'FULL_SHIP' : customQty > 0 ? 'PARTIAL_SHIP' : 'HOLD_FOR_FULL',
        reason: `Manual Operator Override: Assigned ${customQty}/${requestedQty} units.`,
        priorityScore: order.priorityScore,
        starvationGuarded: isStarvationGuarded,
      });
      continue;
    }

    if (remainingUnits >= requestedQty) {
      // Full allocation possible
      remainingUnits -= requestedQty;
      recommendations.push({
        orderId: order.id,
        customerName: order.customerName,
        customerTier: order.customerTier,
        requestedQty,
        recommendedQty: requestedQty,
        action: 'FULL_SHIP',
        reason: `Full allocation: Highest priority in batch (${order.priorityScore.toFixed(2)})${
          isStarvationGuarded ? ' [Starvation Guard Protected]' : ''
        }.`,
        priorityScore: order.priorityScore,
        starvationGuarded: isStarvationGuarded,
      });
    } else if (remainingUnits > 0) {
      // Scarcity decision branch: Partial vs Substitute vs Hold
      const partialRatio = remainingUnits / requestedQty;
      const allowsPartial = order.allowPartialShipment !== false;
      const isEligibleTier = order.customerTier !== 'New';

      if (
        partialRatio >= PARTIAL_SHIPMENT_MIN_RATIO &&
        allowsPartial &&
        isEligibleTier
      ) {
        // Recommend PARTIAL SHIP
        const allocatedUnits = remainingUnits;
        remainingUnits = 0;
        recommendations.push({
          orderId: order.id,
          customerName: order.customerName,
          customerTier: order.customerTier,
          requestedQty,
          recommendedQty: allocatedUnits,
          action: 'PARTIAL_SHIP',
          reason: `Partial Ship recommended: Available units (${allocatedUnits}) satisfy ${(
            partialRatio * 100
          ).toFixed(0)}% of demand (≥70% threshold) for ${order.customerTier} customer. Remainder backordered.`,
          priorityScore: order.priorityScore,
          starvationGuarded: isStarvationGuarded,
        });
      } else if (bestSubstituteSku && substituteStock >= requestedQty) {
        // Recommend SUBSTITUTE
        const subProd = allProducts.get(bestSubstituteSku);
        recommendations.push({
          orderId: order.id,
          customerName: order.customerName,
          customerTier: order.customerTier,
          requestedQty,
          recommendedQty: 0,
          action: 'SUBSTITUTE',
          substituteSku: bestSubstituteSku,
          reason: `Substitute recommended: Partial ratio (${(
            partialRatio * 100
          ).toFixed(0)}%) < 70% threshold. Compatible SKU ${bestSubstituteSku} (${
            subProd?.name || 'Substitute'
          }) has ${substituteStock} units available.`,
          priorityScore: order.priorityScore,
          starvationGuarded: isStarvationGuarded,
        });
      } else {
        // Recommend HOLD FOR FULL
        recommendations.push({
          orderId: order.id,
          customerName: order.customerName,
          customerTier: order.customerTier,
          requestedQty,
          recommendedQty: 0,
          action: 'HOLD_FOR_FULL',
          reason: !allowsPartial
            ? `Hold for full: Customer order prohibits partial shipments.`
            : order.customerTier === 'New'
            ? `Hold for full: 'New' customer tier policy requires complete first shipment.`
            : `Hold for full: Available stock (${remainingUnits}) meets only ${(
                partialRatio * 100
              ).toFixed(0)}% of demand (below 70% fulfillment threshold).`,
          priorityScore: order.priorityScore,
          starvationGuarded: isStarvationGuarded,
        });
      }
    } else {
      // 0 units remaining: check substitute or backorder/hold
      if (bestSubstituteSku && substituteStock >= requestedQty) {
        const subProd = allProducts.get(bestSubstituteSku);
        recommendations.push({
          orderId: order.id,
          customerName: order.customerName,
          customerTier: order.customerTier,
          requestedQty,
          recommendedQty: 0,
          action: 'SUBSTITUTE',
          substituteSku: bestSubstituteSku,
          reason: `Substitute recommended: Zero primary stock left. Compatible SKU ${bestSubstituteSku} (${
            subProd?.name || 'Substitute'
          }) is in stock (${substituteStock} units).`,
          priorityScore: order.priorityScore,
          starvationGuarded: isStarvationGuarded,
        });
      } else {
        recommendations.push({
          orderId: order.id,
          customerName: order.customerName,
          customerTier: order.customerTier,
          requestedQty,
          recommendedQty: 0,
          action: 'HOLD_FOR_FULL',
          reason: `Hold for full: Zero units available. Queued for next supplier replenishment batch.`,
          priorityScore: order.priorityScore,
          starvationGuarded: isStarvationGuarded,
        });
      }
    }
  }

  return {
    sku: product.sku,
    productName: product.name,
    availableStock,
    totalRequested,
    deficit,
    competingOrders: recommendations,
    hasSubstitutes: Boolean(bestSubstituteSku && substituteStock > 0),
    substituteSkuAvailable: bestSubstituteSku,
    substituteStock,
    resolutionStatus: overrides ? 'OPERATOR_OVERRIDDEN' : 'SYSTEM_RECOMMENDED',
  };
}

/**
 * Scans all products and detects active scarcity conflicts across the warehouse.
 */
export function detectAllScarcityConflicts(
  products: Product[],
  orders: Order[],
  simulatedTime: string,
  overridesMap?: Record<string, Record<string, number>>
): ScarcityConflict[] {
  const productMap = new Map(products.map((p) => [p.sku, p]));
  const conflicts: ScarcityConflict[] = [];

  for (const product of products) {
    const productOverrides = overridesMap?.[product.sku];
    const conflict = solveScarceAllocation(
      product,
      productMap,
      orders,
      simulatedTime,
      productOverrides
    );
    if (conflict) {
      conflicts.push(conflict);
    }
  }

  return conflicts;
}
