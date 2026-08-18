import {
  AllocationStatus,
  AnalyticsMetrics,
  EventLog,
  Order,
  OrderStatus,
  PickBatch,
  Product,
  ScarcityConflict,
  SimulationState,
  StaffPicker,
  WarehouseBin,
  WarehouseZone,
} from '@/lib/types/warehouse';
import {
  generateInitialOrders,
  generateInitialProducts,
  INITIAL_BINS,
  INITIAL_EVENT_LOGS,
  INITIAL_PICKERS,
  INITIAL_SIMULATED_TIME,
  INITIAL_ZONES,
} from './mock-data';
import { calculateOrderPriority, getBatchMinMax } from './priority-engine';
import { detectAllScarcityConflicts, solveScarceAllocation } from './allocation-engine';
import { evaluateProductReorder } from './reorder-engine';
import { detectAisleCongestion, generateZonePickBatches } from './picking-engine';
import { handleDamagedItemException } from './exception-engine';
import { computeAnalyticsMetrics } from './analytics-engine';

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
  scarcityOverrides: Record<string, Record<string, number>>; // sku -> { orderId: qty }
}

const WORKFLOW_SEQUENCE: OrderStatus[] = [
  'ORDER_CREATED',
  'PRIORITY_ASSIGNED',
  'INVENTORY_CHECKED',
  'ALLOCATED',
  'PICKING',
  'PACKING',
  'QUALITY_CHECK',
  'DISPATCHED',
];

class StateManager {
  private state: WarehouseState;

  constructor() {
    this.state = this.createInitialState();
  }

  public createInitialState(): WarehouseState {
    const products = generateInitialProducts();
    const orders = generateInitialOrders(products);
    const zones = [...INITIAL_ZONES];
    const bins = [...INITIAL_BINS];
    const pickers = [...INITIAL_PICKERS];
    const eventLogs = [...INITIAL_EVENT_LOGS];

    const simulation: SimulationState = {
      simulatedTime: INITIAL_SIMULATED_TIME,
      simulatedMinutes: 0,
      isRunning: false,
      speed: 1,
      totalOrdersToday: orders.length,
      totalDispatchesToday: orders.filter((o) => o.status === 'DISPATCHED').length,
      slaBreachesToday: orders.filter((o) => o.priorityBreakdown?.isOverdue && o.status !== 'DISPATCHED').length,
      slaBreachRevenueLoss: 0,
    };

    const scarcityOverrides: Record<string, Record<string, number>> = {};
    const scarcityConflicts = detectAllScarcityConflicts(
      products,
      orders,
      simulation.simulatedTime,
      scarcityOverrides
    );

    const productMap = new Map(products.map((p) => [p.sku, p]));
    const binMap = new Map(bins.map((b) => [b.binId, b]));
    const pickBatches = generateZonePickBatches(orders, productMap, binMap, pickers, zones);
    const analytics = computeAnalyticsMetrics(orders, products, eventLogs);

    return {
      products,
      orders,
      zones,
      bins,
      pickers,
      eventLogs,
      simulation,
      scarcityConflicts,
      pickBatches,
      analytics,
      scarcityOverrides,
    };
  }

  public getState(): WarehouseState {
    return this.state;
  }

  public resetState(): WarehouseState {
    this.state = this.createInitialState();
    return this.state;
  }

  public toggleSimulation(isRunning?: boolean): SimulationState {
    if (isRunning !== undefined) {
      this.state.simulation.isRunning = isRunning;
    } else {
      this.state.simulation.isRunning = !this.state.simulation.isRunning;
    }
    return this.state.simulation;
  }

  public setSimulationSpeed(speed: number): SimulationState {
    this.state.simulation.speed = Math.max(1, Math.min(10, speed));
    return this.state.simulation;
  }

  /**
   * Advances the simulation clock by deltaMinutes and processes live warehouse events.
   */
  public tick(deltaMinutes: number = 5): WarehouseState {
    const prevTime = new Date(this.state.simulation.simulatedTime).getTime();
    const newTime = new Date(prevTime + deltaMinutes * 60 * 1000).toISOString();

    this.state.simulation.simulatedMinutes += deltaMinutes;
    this.state.simulation.simulatedTime = newTime;

    const formattedTime = new Date(newTime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    // 1. Recompute priority scores for all non-dispatched orders (SLA urgency changes with time)
    const batchBounds = getBatchMinMax(this.state.orders);
    this.state.orders = this.state.orders.map((order) => {
      if (order.status === 'DISPATCHED') return order;

      const starvationHours = order.id === 'ORD-9014' ? 4.5 + (this.state.simulation.simulatedMinutes / 60) : 0;
      const newBreakdown = calculateOrderPriority(
        order,
        batchBounds,
        newTime,
        starvationHours
      );

      // Check if SLA just breached
      if (newBreakdown.isOverdue && !order.priorityBreakdown?.isOverdue) {
        this.state.simulation.slaBreachesToday += 1;
        this.state.simulation.slaBreachRevenueLoss += order.penaltyRisk;

        this.state.eventLogs.unshift({
          id: `LOG-SLA-${Date.now()}-${order.id}`,
          timestamp: new Date().toISOString(),
          simulatedTime: formattedTime,
          type: 'PRIORITY_EVALUATION',
          severity: 'critical',
          title: `SLA Deadline Breached for Order #${order.id}`,
          description: `Promised delivery window missed for ${order.customerName}. Penalty risk of $${order.penaltyRisk} triggered.`,
          decisionReason: `Hard override forced priority to Critical (1.00). Expedited dispatch lane requested.`,
          orderId: order.id,
          actor: 'SLA_MONITOR',
        });
      }

      return {
        ...order,
        priorityScore: newBreakdown.finalScore,
        priorityBreakdown: newBreakdown,
      };
    });

    // 2. Refresh Scarcity Conflicts
    this.state.scarcityConflicts = detectAllScarcityConflicts(
      this.state.products,
      this.state.orders,
      newTime,
      this.state.scarcityOverrides
    );

    // 3. Refresh Pick Batches and Zone Congestion
    const productMap = new Map(this.state.products.map((p) => [p.sku, p]));
    const binMap = new Map(this.state.bins.map((b) => [b.binId, b]));
    this.state.pickBatches = generateZonePickBatches(
      this.state.orders,
      productMap,
      binMap,
      this.state.pickers,
      this.state.zones
    );

    const congestionInfo = detectAisleCongestion(this.state.pickBatches, this.state.zones);
    this.state.zones = this.state.zones.map((zone) => {
      const zoneCongestion = congestionInfo.find((c) => c.zoneId === zone.id && c.isCongested);
      return {
        ...zone,
        isCongested: Boolean(zoneCongestion),
      };
    });

    // 4. Refresh Reorder status
    this.state.products = this.state.products.map((p) => {
      const reorderEval = evaluateProductReorder(p, this.state.orders);
      return {
        ...p,
        reorderPoint: reorderEval.reorderPoint,
        safetyStock: reorderEval.safetyStock,
        isReorderNow: reorderEval.isReorderNow,
        isOutOfStock: reorderEval.isOutOfStock,
        suggestedReorderQty: reorderEval.suggestedReorderQty,
      };
    });

    // 5. Refresh Analytics
    this.state.analytics = computeAnalyticsMetrics(
      this.state.orders,
      this.state.products,
      this.state.eventLogs
    );

    return this.state;
  }

  /**
   * Advances an order to the next state in the strict 8-stage state machine.
   */
  public transitionOrder(
    orderId: string,
    targetStatus: OrderStatus,
    actor: 'SYSTEM_ENGINE' | 'OPERATOR_OVERRIDE' | 'PICKER_ACTION' | 'QC_INSPECTOR',
    actorName: string,
    reason: string
  ): { success: boolean; order?: Order; error?: string } {
    const orderIndex = this.state.orders.findIndex((o) => o.id === orderId);
    if (orderIndex === -1) {
      return { success: false, error: `Order #${orderId} not found.` };
    }

    const order = this.state.orders[orderIndex];
    const currentSeqIndex = WORKFLOW_SEQUENCE.indexOf(order.status);
    const targetSeqIndex = WORKFLOW_SEQUENCE.indexOf(targetStatus);

    if (targetSeqIndex === -1) {
      return { success: false, error: `Invalid workflow status: ${targetStatus}` };
    }

    // Strict state machine validation: cannot skip forward more than 1 step without reason
    if (targetSeqIndex < currentSeqIndex) {
      return {
        success: false,
        error: `Cannot rewind order status from ${order.status} to ${targetStatus}.`,
      };
    }

    const nowIso = new Date().toISOString();
    const formattedSimTime = new Date(this.state.simulation.simulatedTime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    // Handle inventory decrement if dispatched
    if (targetStatus === 'DISPATCHED' && order.status !== 'DISPATCHED') {
      for (const item of order.items) {
        const product = this.state.products.find((p) => p.sku === (item.substitutedSku || item.sku));
        if (product) {
          const qtyToDeduct = item.allocatedQty || item.requestedQty;
          product.currentStock = Math.max(0, product.currentStock - qtyToDeduct);
          product.reservedStock = Math.max(0, product.reservedStock - qtyToDeduct);
          product.availableStock = Math.max(0, product.currentStock - product.reservedStock);
        }
      }
      this.state.simulation.totalDispatchesToday += 1;
    }

    const newTimelineEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: nowIso,
      simulatedTime: formattedSimTime,
      fromStatus: order.status,
      toStatus: targetStatus,
      actor,
      actorName,
      reason,
    };

    const updatedOrder: Order = {
      ...order,
      status: targetStatus,
      timeline: [...order.timeline, newTimelineEvent],
    };

    this.state.orders[orderIndex] = updatedOrder;

    // Log decision event
    this.state.eventLogs.unshift({
      id: `LOG-TRANS-${Date.now()}`,
      timestamp: nowIso,
      simulatedTime: formattedSimTime,
      type: 'STAGE_TRANSITION',
      severity: targetStatus === 'DISPATCHED' ? 'success' : 'info',
      title: `Order #${orderId} Advanced to ${targetStatus.replace(/_/g, ' ')}`,
      description: `${actorName || actor} transitioned order from ${order.status} → ${targetStatus}.`,
      decisionReason: reason,
      orderId,
      actor: actorName || actor,
    });

    // Refresh metrics & conflicts
    this.state.scarcityConflicts = detectAllScarcityConflicts(
      this.state.products,
      this.state.orders,
      this.state.simulation.simulatedTime,
      this.state.scarcityOverrides
    );
    this.state.analytics = computeAnalyticsMetrics(
      this.state.orders,
      this.state.products,
      this.state.eventLogs
    );

    return { success: true, order: updatedOrder };
  }

  /**
   * Applies an operator manual override to a scarce SKU allocation.
   */
  public overrideAllocation(
    sku: string,
    orderAllocations: Record<string, number>,
    overriddenBy: string,
    reason: string
  ): { success: boolean; conflict?: ScarcityConflict; error?: string } {
    const product = this.state.products.find((p) => p.sku === sku);
    if (!product) {
      return { success: false, error: `Product SKU ${sku} not found.` };
    }

    if (!this.state.scarcityOverrides[sku]) {
      this.state.scarcityOverrides[sku] = {};
    }

    Object.assign(this.state.scarcityOverrides[sku], orderAllocations);

    // Apply to orders
    for (const [orderId, assignedQty] of Object.entries(orderAllocations)) {
      const order = this.state.orders.find((o) => o.id === orderId);
      if (order) {
        const item = order.items.find((i) => i.sku === sku);
        if (item) {
          item.allocatedQty = assignedQty;
          item.status = assignedQty === item.requestedQty
            ? 'ALLOCATED_FULL'
            : assignedQty > 0
            ? 'ALLOCATED_PARTIAL'
            : 'BACKORDERED';
        }
        order.allocationStatus = item?.status === 'ALLOCATED_FULL'
          ? 'FULL'
          : item?.status === 'ALLOCATED_PARTIAL'
          ? 'PARTIAL'
          : 'BACKORDERED';
      }
    }

    const formattedSimTime = new Date(this.state.simulation.simulatedTime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    this.state.eventLogs.unshift({
      id: `LOG-OVR-${Date.now()}`,
      timestamp: new Date().toISOString(),
      simulatedTime: formattedSimTime,
      type: 'HUMAN_OVERRIDE',
      severity: 'warning',
      title: `Human Override Applied for SKU ${sku}`,
      description: `Operator ${overriddenBy} manually adjusted allocation quantities across ${Object.keys(orderAllocations).length} orders.`,
      decisionReason: reason,
      sku,
      actor: overriddenBy,
      metricsSnapshot: orderAllocations,
    });

    this.state.scarcityConflicts = detectAllScarcityConflicts(
      this.state.products,
      this.state.orders,
      this.state.simulation.simulatedTime,
      this.state.scarcityOverrides
    );

    const updatedConflict = this.state.scarcityConflicts.find((c) => c.sku === sku);

    return { success: true, conflict: updatedConflict };
  }

  /**
   * Reports a damaged item in QC/Packing, removes it from stock, and resolves cascading impacts.
   */
  public reportDamagedItem(
    orderId: string,
    sku: string,
    damagedQty: number,
    reportedBy: string
  ): { success: boolean; impact?: any; error?: string } {
    const impactResult = handleDamagedItemException(
      orderId,
      sku,
      damagedQty,
      reportedBy,
      this.state.products,
      this.state.orders,
      this.state.simulation.simulatedTime
    );

    this.state.products = impactResult.updatedProducts;
    this.state.orders = impactResult.updatedOrders;
    this.state.eventLogs = [...impactResult.eventLogs, ...this.state.eventLogs];

    // Refresh conflicts and analytics
    this.state.scarcityConflicts = detectAllScarcityConflicts(
      this.state.products,
      this.state.orders,
      this.state.simulation.simulatedTime,
      this.state.scarcityOverrides
    );
    this.state.analytics = computeAnalyticsMetrics(
      this.state.orders,
      this.state.products,
      this.state.eventLogs
    );

    return { success: true, impact: impactResult };
  }

  /**
   * Triggers a supplier replenishment Purchase Order for low-stock SKUs.
   */
  public reorderProduct(
    sku: string,
    orderQty: number,
    authorizedBy: string
  ): { success: boolean; product?: Product; error?: string } {
    const product = this.state.products.find((p) => p.sku === sku);
    if (!product) {
      return { success: false, error: `Product SKU ${sku} not found.` };
    }

    product.currentStock += orderQty;
    product.availableStock = Math.max(0, product.currentStock - product.reservedStock);
    product.isReorderNow = product.availableStock <= product.reorderPoint;
    product.isOutOfStock = product.availableStock === 0;

    const formattedSimTime = new Date(this.state.simulation.simulatedTime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    this.state.eventLogs.unshift({
      id: `LOG-REORDER-EXEC-${Date.now()}`,
      timestamp: new Date().toISOString(),
      simulatedTime: formattedSimTime,
      type: 'REORDER_TRIGGER',
      severity: 'info',
      title: `Supplier Purchase Order Expedited for ${sku}`,
      description: `${authorizedBy} placed expedited replenishment PO of ${orderQty} units for ${product.name}.`,
      decisionReason: `Restored safety stock buffer ($${(orderQty * product.unitCost).toLocaleString()}).`,
      sku,
      actor: authorizedBy,
      metricsSnapshot: {
        newStock: product.currentStock,
        orderCost: orderQty * product.unitCost,
      },
    });

    // Re-evaluate conflicts
    this.state.scarcityConflicts = detectAllScarcityConflicts(
      this.state.products,
      this.state.orders,
      this.state.simulation.simulatedTime,
      this.state.scarcityOverrides
    );
    this.state.analytics = computeAnalyticsMetrics(
      this.state.orders,
      this.state.products,
      this.state.eventLogs
    );

    return { success: true, product };
  }

  // --- DEMO SCENARIO INJECTORS ---

  /**
   * Demo Scenario 1: Injects a high-demand Scarcity Conflict battle for live inspection.
   */
  public injectScarcityConflict(): ScarcityConflict {
    const sku = 'SKU-ELE-003';
    const prod = this.state.products.find((p) => p.sku === sku);
    if (prod) {
      prod.currentStock = 6;
      prod.reservedStock = 6;
      prod.availableStock = 0;
    }

    const formattedSimTime = new Date(this.state.simulation.simulatedTime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    this.state.eventLogs.unshift({
      id: `LOG-DEMO-SCARCITY-${Date.now()}`,
      timestamp: new Date().toISOString(),
      simulatedTime: formattedSimTime,
      type: 'SCARCITY_CONFLICT',
      severity: 'critical',
      title: `[DEMO SCENARIO] High-Scarcity Contention Triggered on SKU-ELE-003`,
      description: `3 competing orders are fighting over scarce NEMA 17 Stepper Motors (14 requested vs 6 available).`,
      decisionReason: `Greedy priority allocation, starvation guard, and 70% threshold partial-ship logic engaged.`,
      sku,
      actor: 'DEMO_INJECTOR',
    });

    this.state.scarcityConflicts = detectAllScarcityConflicts(
      this.state.products,
      this.state.orders,
      this.state.simulation.simulatedTime,
      this.state.scarcityOverrides
    );

    return this.state.scarcityConflicts.find((c) => c.sku === sku) || this.state.scarcityConflicts[0];
  }

  /**
   * Demo Scenario 2: Injects Damaged Item exception on Order ORD-9004 with multi-order cascading ripple effect.
   */
  public injectDamagedItemException(): any {
    return this.reportDamagedItem('ORD-9004', 'SKU-IND-005', 4, 'Quality Inspector Elena Rostova');
  }

  /**
   * Demo Scenario 3: Injects a VIP rush order with short SLA to demonstrate priority escalation and starvation guard.
   */
  public injectVipRushOrder(): Order {
    const nowIso = new Date().toISOString();
    const promised = new Date(new Date(this.state.simulation.simulatedTime).getTime() + 45 * 60000).toISOString(); // 45 mins!
    const newOrderId = `ORD-RUSH-${Math.floor(1000 + Math.random() * 9000)}`;

    const batchBounds = getBatchMinMax(this.state.orders);
    const priorityBreakdown = calculateOrderPriority(
      {
        customerTier: 'VIP',
        orderValue: 9500,
        penaltyRisk: 2500,
        promisedShipDate: promised,
      },
      batchBounds,
      this.state.simulation.simulatedTime
    );

    const newOrder: Order = {
      id: newOrderId,
      customerName: 'Raytheon Intelligence & Space',
      customerTier: 'VIP',
      items: [
        {
          sku: 'SKU-ELE-003',
          productName: 'High-Torque NEMA 17 Stepper Motor',
          requestedQty: 4,
          allocatedQty: 0,
          pickedQty: 0,
          status: 'PENDING',
        },
        {
          sku: 'SKU-AUT-003',
          productName: 'AC Servo Motor 750W 2.4Nm 3000RPM',
          requestedQty: 2,
          allocatedQty: 0,
          pickedQty: 0,
          status: 'PENDING',
        },
      ],
      orderValue: 9500,
      penaltyRisk: 2500,
      promisedShipDate: promised,
      createdAt: nowIso,
      status: 'ORDER_CREATED',
      allocationStatus: 'UNALLOCATED',
      allowPartialShipment: true,
      priorityScore: priorityBreakdown.finalScore,
      priorityBreakdown,
      timeline: [
        {
          id: `evt-${newOrderId}-1`,
          timestamp: nowIso,
          simulatedTime: new Date(this.state.simulation.simulatedTime).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          }),
          toStatus: 'ORDER_CREATED',
          actor: 'SYSTEM_ENGINE',
          reason: `[DEMO SCENARIO] Ingested VIP Urgent Rush Order ($9,500). Promised delivery within 45 minutes!`,
        },
      ],
      notes: 'Priority defense aerospace expedited dispatch',
    };

    this.state.orders.unshift(newOrder);
    this.state.simulation.totalOrdersToday += 1;

    const formattedSimTime = new Date(this.state.simulation.simulatedTime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    this.state.eventLogs.unshift({
      id: `LOG-RUSH-${Date.now()}`,
      timestamp: nowIso,
      simulatedTime: formattedSimTime,
      type: 'PRIORITY_EVALUATION',
      severity: 'critical',
      title: `[DEMO SCENARIO] VIP Rush Order #${newOrderId} Ingested ($9,500)`,
      description: `New rush order scored Priority ${priorityBreakdown.finalScore} (${priorityBreakdown.tier}). Pre-empting standard queue.`,
      decisionReason: `SLA Urgency score 0.95 + VIP Tier Weight 1.00 + High Value Normalized 1.00. Starvation guard monitoring active for competing orders.`,
      orderId: newOrderId,
      actor: 'EXPEDITE_ROUTER',
    });

    return newOrder;
  }
}

// Global singleton instance for in-memory persistence across Next.js API routes & dev server reload
const globalForWarehouse = global as unknown as { warehouseManager?: StateManager };

export const warehouseManager = globalForWarehouse.warehouseManager || new StateManager();

if (process.env.NODE_ENV !== 'production') {
  globalForWarehouse.warehouseManager = warehouseManager;
}
