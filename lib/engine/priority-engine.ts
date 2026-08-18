import { CustomerTier, Order, PriorityBreakdown, PriorityTier } from '@/lib/types/warehouse';

export const PRIORITY_WEIGHTS = {
  SLA_URGENCY: 0.35,
  CUSTOMER_TIER: 0.25,
  ORDER_VALUE: 0.20,
  PENALTY_RISK: 0.20,
} as const;

export const CUSTOMER_TIER_WEIGHTS: Record<CustomerTier, number> = {
  VIP: 1.0,
  Standard: 0.6,
  New: 0.4,
};

/**
 * Calculates the SLA urgency factor based on remaining hours until promised ship deadline.
 */
export function computeSlaUrgency(
  promisedShipDate: string,
  simulatedTime: string
): { urgency: number; hoursRemaining: number; isOverdue: boolean } {
  const promised = new Date(promisedShipDate).getTime();
  const current = new Date(simulatedTime).getTime();
  const diffMs = promised - current;
  const hoursRemaining = Number((diffMs / (1000 * 60 * 60)).toFixed(1));

  if (hoursRemaining <= 0) {
    return { urgency: 1.0, hoursRemaining, isOverdue: true };
  }
  if (hoursRemaining <= 1.5) {
    return { urgency: 0.95, hoursRemaining, isOverdue: false };
  }
  if (hoursRemaining <= 3.0) {
    return { urgency: 0.85, hoursRemaining, isOverdue: false };
  }
  if (hoursRemaining <= 6.0) {
    return { urgency: 0.70, hoursRemaining, isOverdue: false };
  }
  if (hoursRemaining <= 12.0) {
    return { urgency: 0.50, hoursRemaining, isOverdue: false };
  }
  if (hoursRemaining <= 24.0) {
    return { urgency: 0.30, hoursRemaining, isOverdue: false };
  }
  return { urgency: 0.15, hoursRemaining, isOverdue: false };
}

/**
 * Normalizes values using min-max scaling across the active order batch.
 */
export function getBatchMinMax(orders: Order[]): {
  minValue: number;
  maxValue: number;
  minPenalty: number;
  maxPenalty: number;
} {
  if (!orders || orders.length === 0) {
    return { minValue: 0, maxValue: 1000, minPenalty: 0, maxPenalty: 500 };
  }

  const values = orders.map((o) => o.orderValue || 0);
  const penalties = orders.map((o) => o.penaltyRisk || 0);

  return {
    minValue: Math.min(...values),
    maxValue: Math.max(...values),
    minPenalty: Math.min(...penalties),
    maxPenalty: Math.max(...penalties),
  };
}

/**
 * Computes the priority score and mathematical breakdown for an order.
 */
export function calculateOrderPriority(
  order: Pick<Order, 'customerTier' | 'orderValue' | 'penaltyRisk' | 'promisedShipDate'>,
  batchBounds: {
    minValue: number;
    maxValue: number;
    minPenalty: number;
    maxPenalty: number;
  },
  simulatedTime: string,
  starvationHoursWaiting: number = 0
): PriorityBreakdown {
  const { urgency: slaUrgencyScore, hoursRemaining, isOverdue } = computeSlaUrgency(
    order.promisedShipDate,
    simulatedTime
  );

  const customerTierWeight = CUSTOMER_TIER_WEIGHTS[order.customerTier] || 0.5;

  // Min-max normalization
  const valRange = batchBounds.maxValue - batchBounds.minValue || 1;
  const orderValueNormalized = Math.min(
    1,
    Math.max(0, (order.orderValue - batchBounds.minValue) / valRange)
  );

  const penRange = batchBounds.maxPenalty - batchBounds.minPenalty || 1;
  const penaltyRiskNormalized = Math.min(
    1,
    Math.max(0, (order.penaltyRisk - batchBounds.minPenalty) / penRange)
  );

  // Linear combination
  const rawScore =
    PRIORITY_WEIGHTS.SLA_URGENCY * slaUrgencyScore +
    PRIORITY_WEIGHTS.CUSTOMER_TIER * customerTierWeight +
    PRIORITY_WEIGHTS.ORDER_VALUE * orderValueNormalized +
    PRIORITY_WEIGHTS.PENALTY_RISK * penaltyRiskNormalized;

  let finalScore = Number(rawScore.toFixed(3));
  let starvationEscalated = false;

  // Starvation guard bonus if waiting > 4 hours and approaching SLA
  if (starvationHoursWaiting >= 4 && hoursRemaining <= 8 && !isOverdue) {
    starvationEscalated = true;
    finalScore = Math.min(0.99, Number((finalScore + 0.20).toFixed(3)));
  }

  // Hard override for past-due orders
  if (isOverdue) {
    finalScore = Math.max(finalScore, 0.95);
  }

  // Bucket assignment
  let tier: PriorityTier = 'Low';
  if (isOverdue || finalScore >= 0.80) {
    tier = 'Critical';
  } else if (finalScore >= 0.60) {
    tier = 'High';
  } else if (finalScore >= 0.40) {
    tier = 'Medium';
  } else {
    tier = 'Low';
  }

  const formulaString = `(${PRIORITY_WEIGHTS.SLA_URGENCY} × ${slaUrgencyScore.toFixed(2)}) + (${PRIORITY_WEIGHTS.CUSTOMER_TIER} × ${customerTierWeight.toFixed(2)}) + (${PRIORITY_WEIGHTS.ORDER_VALUE} × ${orderValueNormalized.toFixed(2)}) + (${PRIORITY_WEIGHTS.PENALTY_RISK} × ${penaltyRiskNormalized.toFixed(2)})${
    starvationEscalated ? ' + 0.20 [Starvation Boost]' : ''
  }${isOverdue ? ' [Overdue Critical Override]' : ''}`;

  return {
    slaUrgencyScore: Number(slaUrgencyScore.toFixed(2)),
    customerTierWeight,
    orderValueNormalized: Number(orderValueNormalized.toFixed(2)),
    penaltyRiskNormalized: Number(penaltyRiskNormalized.toFixed(2)),
    rawScore: Number(rawScore.toFixed(3)),
    finalScore,
    tier,
    hoursUntilSla: hoursRemaining,
    isOverdue,
    starvationEscalated,
    starvationHoursWaiting,
    formulaString,
  };
}
