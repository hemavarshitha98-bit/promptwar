import { Order, Product } from '@/lib/types/warehouse';

export const Z_SCORE_95_PCT = 1.645; // 95% service level standard normal distribution z-score

export interface ReorderMathBreakdown {
  sku: string;
  name: string;
  avgDailyUsage: number;
  stdDevDailyUsage: number;
  leadTimeDays: number;
  zScore: number;
  leadTimeSqrt: number;
  safetyStock: number;
  leadTimeDemand: number;
  reorderPoint: number;
  currentStock: number;
  reservedStock: number;
  availableStock: number;
  isReorderNow: boolean;
  isOutOfStock: boolean;
  suggestedReorderQty: number;
  targetStock30Days: number;
  blockedOrderIds: string[];
  reorderFormula: string;
  safetyStockFormula: string;
}

/**
 * Calculates safety stock using Z-score (95% service level), standard deviation of daily demand, and square root of lead time.
 */
export function calculateSafetyStock(stdDevDailyUsage: number, leadTimeDays: number): number {
  const z = Z_SCORE_95_PCT;
  const sqrtL = Math.sqrt(Math.max(1, leadTimeDays));
  const rawSafetyStock = z * stdDevDailyUsage * sqrtL;
  return Math.max(1, Math.ceil(rawSafetyStock));
}

/**
 * Calculates reorder point: (avg_daily_usage * lead_time_days) + safety_stock
 */
export function calculateReorderPoint(
  avgDailyUsage: number,
  leadTimeDays: number,
  safetyStock: number
): number {
  const leadTimeDemand = avgDailyUsage * leadTimeDays;
  return Math.ceil(leadTimeDemand + safetyStock);
}

/**
 * Evaluates stock replenishment parameters and identifies blocked orders for a given product.
 */
export function evaluateProductReorder(
  product: Product,
  pendingOrders: Order[] = []
): ReorderMathBreakdown {
  const leadTimeSqrt = Number(Math.sqrt(Math.max(1, product.leadTimeDays)).toFixed(2));
  const safetyStock = calculateSafetyStock(product.stdDevDailyUsage, product.leadTimeDays);
  const leadTimeDemand = Number((product.avgDailyUsage * product.leadTimeDays).toFixed(1));
  const reorderPoint = calculateReorderPoint(product.avgDailyUsage, product.leadTimeDays, safetyStock);

  const availableStock = Math.max(0, product.currentStock - product.reservedStock);
  const isReorderNow = availableStock <= reorderPoint;
  const isOutOfStock = availableStock === 0;

  // Target 30-day coverage: 30 * avgDailyUsage
  const targetStock30Days = Math.ceil(30 * product.avgDailyUsage);
  const suggestedReorderQty = isReorderNow
    ? Math.max(10, targetStock30Days - availableStock)
    : 0;

  // Identify pending orders requesting this SKU that lack stock
  const blockedOrderIds = pendingOrders
    .filter((order) =>
      order.status !== 'DISPATCHED' &&
      order.items.some((item) => item.sku === product.sku && item.status !== 'ALLOCATED_FULL')
    )
    .map((o) => o.id);

  const safetyStockFormula = `SS = Z(0.95) × σ_d × √L = ${Z_SCORE_95_PCT} × ${product.stdDevDailyUsage.toFixed(1)} × √${product.leadTimeDays} = ${safetyStock} units`;
  const reorderFormula = `ROP = (d̄ × L) + SS = (${product.avgDailyUsage.toFixed(1)} × ${product.leadTimeDays}) + ${safetyStock} = ${reorderPoint} units`;

  return {
    sku: product.sku,
    name: product.name,
    avgDailyUsage: product.avgDailyUsage,
    stdDevDailyUsage: product.stdDevDailyUsage,
    leadTimeDays: product.leadTimeDays,
    zScore: Z_SCORE_95_PCT,
    leadTimeSqrt,
    safetyStock,
    leadTimeDemand,
    reorderPoint,
    currentStock: product.currentStock,
    reservedStock: product.reservedStock,
    availableStock,
    isReorderNow,
    isOutOfStock,
    suggestedReorderQty,
    targetStock30Days,
    blockedOrderIds,
    reorderFormula,
    safetyStockFormula,
  };
}
