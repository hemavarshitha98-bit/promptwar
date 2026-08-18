export type CustomerTier = 'VIP' | 'Standard' | 'New';

export type PriorityTier = 'Critical' | 'High' | 'Medium' | 'Low';

export type OrderStatus =
  | 'ORDER_CREATED'
  | 'PRIORITY_ASSIGNED'
  | 'INVENTORY_CHECKED'
  | 'ALLOCATED'
  | 'PICKING'
  | 'PACKING'
  | 'QUALITY_CHECK'
  | 'DISPATCHED';

export type AllocationStatus = 'FULL' | 'PARTIAL' | 'BACKORDERED' | 'UNALLOCATED';

export type ProductCategory =
  | 'Electronics & Robotics'
  | 'Industrial Machinery & Tools'
  | 'Safety & PPE'
  | 'Packaging & Shipping'
  | 'Automotive & Precision';

export interface DailyUsageRecord {
  day: number;
  qty: number;
}

export interface Product {
  sku: string;
  name: string;
  category: ProductCategory;
  unit: string;
  currentStock: number;
  reservedStock: number;
  availableStock: number; // currentStock - reservedStock
  reorderPoint: number;
  safetyStock: number;
  avgDailyUsage: number; // 30-day mean
  stdDevDailyUsage: number; // 30-day standard deviation
  leadTimeDays: number;
  zoneId: string;
  aisle: string;
  rack: string;
  bin: string;
  unitCost: number;
  damagedQuarantinedQty: number;
  substituteSkus: string[];
  historicalDailyUsage: DailyUsageRecord[];
  isReorderNow: boolean;
  isOutOfStock: boolean;
  suggestedReorderQty: number;
}

export interface OrderItem {
  sku: string;
  productName: string;
  requestedQty: number;
  allocatedQty: number;
  pickedQty: number;
  status: 'PENDING' | 'ALLOCATED_FULL' | 'ALLOCATED_PARTIAL' | 'SUBSTITUTED' | 'BACKORDERED';
  substitutedSku?: string;
  substitutionReason?: string;
}

export interface PriorityBreakdown {
  slaUrgencyScore: number; // 0..1
  customerTierWeight: number; // 0..1 (VIP=1.0, Standard=0.6, New=0.4)
  orderValueNormalized: number; // 0..1
  penaltyRiskNormalized: number; // 0..1
  rawScore: number;
  finalScore: number;
  tier: PriorityTier;
  hoursUntilSla: number;
  isOverdue: boolean;
  starvationEscalated?: boolean;
  starvationHoursWaiting?: number;
  formulaString: string;
}

export interface OrderTimelineEvent {
  id: string;
  timestamp: string;
  simulatedTime: string;
  fromStatus?: OrderStatus;
  toStatus: OrderStatus;
  actor: 'SYSTEM_ENGINE' | 'OPERATOR_OVERRIDE' | 'PICKER_ACTION' | 'QC_INSPECTOR';
  actorName?: string;
  reason: string;
  meta?: Record<string, any>;
}

export interface Order {
  id: string;
  customerName: string;
  customerTier: CustomerTier;
  items: OrderItem[];
  orderValue: number;
  penaltyRisk: number; // $ penalty if SLA missed
  promisedShipDate: string; // ISO or formatted simulated time
  createdAt: string;
  status: OrderStatus;
  allocationStatus: AllocationStatus;
  allowPartialShipment: boolean;
  priorityScore: number;
  priorityBreakdown: PriorityBreakdown;
  assignedPickerId?: string;
  assignedPickerName?: string;
  currentStageStartedAt?: string;
  timeline: OrderTimelineEvent[];
  allocationNotes?: string;
  notes?: string;
}

export interface WarehouseBin {
  binId: string;
  zoneId: string;
  aisle: string;
  rack: string;
  bin: string;
  skus: string[];
  pickSequence: number;
  xCoord: number; // 0-100% for warehouse map
  yCoord: number; // 0-100% for warehouse map
}

export interface WarehouseZone {
  id: string;
  name: string;
  description: string;
  color: string;
  aisles: string[];
  totalBins: number;
  isCongested?: boolean;
  activePickersCount?: number;
}

export interface StaffPicker {
  id: string;
  name: string;
  avatar: string;
  zoneAssigned: string;
  currentTask: string;
  currentOrderId?: string;
  status: 'IDLE' | 'PICKING' | 'ON_BREAK' | 'STAGED';
  tasksCompletedToday: number;
  speedRating: number; // items per minute
  currentAisle?: string;
}

export interface EventLog {
  id: string;
  timestamp: string;
  simulatedTime: string;
  type:
    | 'PRIORITY_EVALUATION'
    | 'SCARCITY_CONFLICT'
    | 'ALLOCATION_DECISION'
    | 'STARVATION_ESCALATION'
    | 'SUBSTITUTION_TRIGGER'
    | 'HUMAN_OVERRIDE'
    | 'REORDER_TRIGGER'
    | 'DAMAGED_ITEM_EXCEPTION'
    | 'CASCADING_IMPACT'
    | 'STAGE_TRANSITION'
    | 'CONGESTION_ALERT'
    | 'DISPATCH_COMPLETED';
  severity: 'info' | 'warning' | 'critical' | 'success';
  title: string;
  description: string;
  decisionReason: string;
  orderId?: string;
  sku?: string;
  actor: string;
  metricsSnapshot?: Record<string, any>;
}

export interface ScarcityRecommendation {
  orderId: string;
  customerName: string;
  customerTier: CustomerTier;
  requestedQty: number;
  recommendedQty: number;
  action: 'PARTIAL_SHIP' | 'HOLD_FOR_FULL' | 'SUBSTITUTE' | 'FULL_SHIP';
  reason: string;
  substituteSku?: string;
  priorityScore: number;
  starvationGuarded: boolean;
}

export interface ScarcityConflict {
  sku: string;
  productName: string;
  availableStock: number;
  totalRequested: number;
  deficit: number;
  competingOrders: ScarcityRecommendation[];
  hasSubstitutes: boolean;
  substituteSkuAvailable?: string;
  substituteStock?: number;
  resolutionStatus: 'SYSTEM_RECOMMENDED' | 'OPERATOR_OVERRIDDEN' | 'RESOLVED';
  activeOverride?: {
    overriddenBy: string;
    overrideReason: string;
    customAllocations: Record<string, number>;
  };
}

export interface PickRouteStep {
  sequence: number;
  binId: string;
  zoneId: string;
  aisle: string;
  rack: string;
  bin: string;
  sku: string;
  productName: string;
  qty: number;
  orderId: string;
  xCoord: number;
  yCoord: number;
  isCompleted: boolean;
}

export interface PickBatch {
  batchId: string;
  zoneId: string;
  orderIds: string[];
  steps: PickRouteStep[];
  assignedPickerId?: string;
  totalItems: number;
  estimatedMinutes: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
  congestionAlert?: boolean;
}

export interface AnalyticsMetrics {
  stageCycleTimes: {
    stage: 'Picking' | 'Packing' | 'Quality Check';
    avgMinutes: number;
    targetMinutes: number;
    isExceeded: boolean;
  }[];
  fulfillmentFunnel: {
    stage: string;
    count: number;
    pctOfTotal: number;
    avgDwellMinutes: number;
  }[];
  topStockoutSkus: {
    sku: string;
    name: string;
    stockoutEvents: number;
    ordersBlocked: number;
    revenueAtRisk: number;
  }[];
  slaComplianceRate: {
    timeBucket: string;
    ratePct: number;
    onTimeCount: number;
    lateCount: number;
  }[];
  dailyDecisionsCount: {
    allocations: number;
    substitutions: number;
    reorders: number;
    exceptions: number;
    overrides: number;
  };
}

export interface SimulationState {
  simulatedTime: string; // e.g. "2026-08-18 09:45 AM"
  simulatedMinutes: number; // elapsed minutes
  isRunning: boolean;
  speed: number; // 1x, 2x, 5x, 10x
  totalOrdersToday: number;
  totalDispatchesToday: number;
  slaBreachesToday: number;
  slaBreachRevenueLoss: number;
}

export interface WarehouseState {
  products: Product[];
  orders: Order[];
  zones: WarehouseZone[];
  bins: WarehouseBin[];
  pickers: StaffPicker[];
  eventLogs: EventLog[];
  simulation: SimulationState;
  scarcityConflicts: ScarcityConflict[];
  pickBatches: PickBatch[];
  analytics: AnalyticsMetrics;
  scarcityOverrides: Record<string, Record<string, number>>;
}
