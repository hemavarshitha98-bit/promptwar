import {
  EventLog,
  Order,
  OrderTimelineEvent,
  Product,
  StaffPicker,
  WarehouseBin,
  WarehouseZone,
} from '@/lib/types/warehouse';
import { calculateOrderPriority, getBatchMinMax } from './priority-engine';
import { evaluateProductReorder } from './reorder-engine';

export const INITIAL_SIMULATED_TIME = '2026-08-18T10:00:00.000Z';

// Helper to generate 30 days of daily usage with a normal-like distribution
function generate30DayUsage(mean: number, variancePct: number): number[] {
  const result: number[] = [];
  for (let i = 1; i <= 30; i++) {
    const factor = 1 + (Math.sin(i * 1.7) * variancePct + (Math.cos(i * 2.3) * variancePct * 0.5));
    result.push(Math.max(1, Math.round(mean * factor)));
  }
  return result;
}

function calculateMeanAndStdDev(usage: number[]): { mean: number; stdDev: number } {
  const mean = usage.reduce((sum, v) => sum + v, 0) / usage.length;
  const variance = usage.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / (usage.length - 1);
  const stdDev = Math.sqrt(variance);
  return {
    mean: Number(mean.toFixed(1)),
    stdDev: Number(stdDev.toFixed(1)),
  };
}

export const INITIAL_ZONES: WarehouseZone[] = [
  {
    id: 'ZONE-A',
    name: 'Zone A — Fast Pick & Electronics',
    description: 'High-velocity small parts, microcontrollers, sensors, and robotics modules',
    color: '#3b82f6', // blue
    aisles: ['A1', 'A2', 'A3', 'A4'],
    totalBins: 8,
    isCongested: false,
    activePickersCount: 2,
  },
  {
    id: 'ZONE-B',
    name: 'Zone B — Heavy Industrial & Power Tools',
    description: 'Heavy duty hardware, electric drives, torque wrenches, and pneumatic valves',
    color: '#8b5cf6', // purple
    aisles: ['B1', 'B2', 'B3'],
    totalBins: 6,
    isCongested: true, // Congestion scenario!
    activePickersCount: 2,
  },
  {
    id: 'ZONE-C',
    name: 'Zone C — Packaging, Bulk & Safety PPE',
    description: 'Corrugated cartons, industrial bubble film, respirators, harnesses, and tape',
    color: '#10b981', // emerald
    aisles: ['C1', 'C2', 'C3'],
    totalBins: 6,
    isCongested: false,
    activePickersCount: 1,
  },
  {
    id: 'ZONE-D',
    name: 'Zone D — Quarantine & Auto-Precision',
    description: 'Quality inspection staging, damaged batches, servo motors, and bearings',
    color: '#f59e0b', // amber
    aisles: ['D1', 'D2'],
    totalBins: 4,
    isCongested: false,
    activePickersCount: 0,
  },
];

export const INITIAL_BINS: WarehouseBin[] = [
  // Zone A
  { binId: 'ZONE-A-A1-R1-B1', zoneId: 'ZONE-A', aisle: 'A1', rack: 'R1', bin: 'B1', skus: ['SKU-ELE-001', 'SKU-ELE-002'], pickSequence: 1, xCoord: 15, yCoord: 20 },
  { binId: 'ZONE-A-A1-R1-B2', zoneId: 'ZONE-A', aisle: 'A1', rack: 'R1', bin: 'B2', skus: ['SKU-ELE-003', 'SKU-ELE-004'], pickSequence: 2, xCoord: 15, yCoord: 35 },
  { binId: 'ZONE-A-A2-R1-B1', zoneId: 'ZONE-A', aisle: 'A2', rack: 'R1', bin: 'B1', skus: ['SKU-ELE-005', 'SKU-ELE-006'], pickSequence: 3, xCoord: 25, yCoord: 20 },
  { binId: 'ZONE-A-A2-R2-B2', zoneId: 'ZONE-A', aisle: 'A2', rack: 'R2', bin: 'B2', skus: ['SKU-ELE-007', 'SKU-ELE-008'], pickSequence: 4, xCoord: 25, yCoord: 35 },
  { binId: 'ZONE-A-A3-R1-B1', zoneId: 'ZONE-A', aisle: 'A3', rack: 'R1', bin: 'B1', skus: ['SKU-ELE-009', 'SKU-ELE-010'], pickSequence: 5, xCoord: 35, yCoord: 20 },
  { binId: 'ZONE-A-A3-R2-B2', zoneId: 'ZONE-A', aisle: 'A3', rack: 'R2', bin: 'B2', skus: ['SKU-ELE-011', 'SKU-ELE-012'], pickSequence: 6, xCoord: 35, yCoord: 35 },
  { binId: 'ZONE-A-A4-R1-B1', zoneId: 'ZONE-A', aisle: 'A4', rack: 'R1', bin: 'B1', skus: ['SKU-ELE-013', 'SKU-ELE-014'], pickSequence: 7, xCoord: 45, yCoord: 20 },
  { binId: 'ZONE-A-A4-R2-B2', zoneId: 'ZONE-A', aisle: 'A4', rack: 'R2', bin: 'B2', skus: ['SKU-ELE-015', 'SKU-ELE-016'], pickSequence: 8, xCoord: 45, yCoord: 35 },

  // Zone B
  { binId: 'ZONE-B-B1-R1-B1', zoneId: 'ZONE-B', aisle: 'B1', rack: 'R1', bin: 'B1', skus: ['SKU-IND-001', 'SKU-IND-002'], pickSequence: 9, xCoord: 60, yCoord: 20 },
  { binId: 'ZONE-B-B1-R2-B2', zoneId: 'ZONE-B', aisle: 'B1', rack: 'R2', bin: 'B2', skus: ['SKU-IND-003', 'SKU-IND-004'], pickSequence: 10, xCoord: 60, yCoord: 35 },
  { binId: 'ZONE-B-B2-R1-B1', zoneId: 'ZONE-B', aisle: 'B2', rack: 'R1', bin: 'B1', skus: ['SKU-IND-005', 'SKU-IND-006'], pickSequence: 11, xCoord: 70, yCoord: 20 },
  { binId: 'ZONE-B-B2-R2-B2', zoneId: 'ZONE-B', aisle: 'B2', rack: 'R2', bin: 'B2', skus: ['SKU-IND-007', 'SKU-IND-008'], pickSequence: 12, xCoord: 70, yCoord: 35 },
  { binId: 'ZONE-B-B3-R1-B1', zoneId: 'ZONE-B', aisle: 'B3', rack: 'R1', bin: 'B1', skus: ['SKU-IND-009', 'SKU-IND-010'], pickSequence: 13, xCoord: 80, yCoord: 20 },
  { binId: 'ZONE-B-B3-R2-B2', zoneId: 'ZONE-B', aisle: 'B3', rack: 'R2', bin: 'B2', skus: ['SKU-IND-011', 'SKU-IND-012'], pickSequence: 14, xCoord: 80, yCoord: 35 },

  // Zone C
  { binId: 'ZONE-C-C1-R1-B1', zoneId: 'ZONE-C', aisle: 'C1', rack: 'R1', bin: 'B1', skus: ['SKU-PKG-001', 'SKU-PKG-002'], pickSequence: 15, xCoord: 15, yCoord: 65 },
  { binId: 'ZONE-C-C1-R2-B2', zoneId: 'ZONE-C', aisle: 'C1', rack: 'R2', bin: 'B2', skus: ['SKU-PKG-003', 'SKU-PKG-004'], pickSequence: 16, xCoord: 15, yCoord: 80 },
  { binId: 'ZONE-C-C2-R1-B1', zoneId: 'ZONE-C', aisle: 'C2', rack: 'R1', bin: 'B1', skus: ['SKU-PKG-005', 'SKU-PKG-006'], pickSequence: 17, xCoord: 25, yCoord: 65 },
  { binId: 'ZONE-C-C2-R2-B2', zoneId: 'ZONE-C', aisle: 'C2', rack: 'R2', bin: 'B2', skus: ['SKU-SAF-001', 'SKU-SAF-002'], pickSequence: 18, xCoord: 25, yCoord: 80 },
  { binId: 'ZONE-C-C3-R1-B1', zoneId: 'ZONE-C', aisle: 'C3', rack: 'R1', bin: 'B1', skus: ['SKU-SAF-003', 'SKU-SAF-004'], pickSequence: 19, xCoord: 35, yCoord: 65 },
  { binId: 'ZONE-C-C3-R2-B2', zoneId: 'ZONE-C', aisle: 'C3', rack: 'R2', bin: 'B2', skus: ['SKU-SAF-005', 'SKU-SAF-006'], pickSequence: 20, xCoord: 35, yCoord: 80 },

  // Zone D
  { binId: 'ZONE-D-D1-R1-B1', zoneId: 'ZONE-D', aisle: 'D1', rack: 'R1', bin: 'B1', skus: ['SKU-AUT-001', 'SKU-AUT-002'], pickSequence: 21, xCoord: 65, yCoord: 65 },
  { binId: 'ZONE-D-D1-R2-B2', zoneId: 'ZONE-D', aisle: 'D1', rack: 'R2', bin: 'B2', skus: ['SKU-AUT-003', 'SKU-AUT-004'], pickSequence: 22, xCoord: 65, yCoord: 80 },
  { binId: 'ZONE-D-D2-R1-B1', zoneId: 'ZONE-D', aisle: 'D2', rack: 'R1', bin: 'B1', skus: ['SKU-AUT-005', 'SKU-AUT-006'], pickSequence: 23, xCoord: 80, yCoord: 65 },
  { binId: 'ZONE-D-D2-R2-B2', zoneId: 'ZONE-D', aisle: 'D2', rack: 'R2', bin: 'B2', skus: ['SKU-AUT-007', 'SKU-AUT-008'], pickSequence: 24, xCoord: 80, yCoord: 80 },
];

export const INITIAL_PICKERS: StaffPicker[] = [
  {
    id: 'PICKER-01',
    name: 'Sarah Chen',
    avatar: '👩🏻‍💼',
    zoneAssigned: 'ZONE-A',
    currentTask: 'Batch Picking #BATCH-ZONE-A-3ORD',
    currentOrderId: 'ORD-9011',
    status: 'PICKING',
    tasksCompletedToday: 18,
    speedRating: 3.4,
    currentAisle: 'A2',
  },
  {
    id: 'PICKER-02',
    name: 'Marcus Vance',
    avatar: '👨🏽‍🏭',
    zoneAssigned: 'ZONE-B',
    currentTask: 'Heavy Pull #BATCH-ZONE-B-2ORD',
    currentOrderId: 'ORD-9014',
    status: 'PICKING',
    tasksCompletedToday: 14,
    speedRating: 2.8,
    currentAisle: 'B1',
  },
  {
    id: 'PICKER-03',
    name: 'Elena Rostova',
    avatar: '👩🏼‍🔬',
    zoneAssigned: 'ZONE-B',
    currentTask: 'Torque Kit Pull #BATCH-ZONE-B-1ORD',
    currentOrderId: 'ORD-9018',
    status: 'PICKING',
    tasksCompletedToday: 21,
    speedRating: 3.9,
    currentAisle: 'B1', // Congestion with Marcus in B1!
  },
  {
    id: 'PICKER-04',
    name: 'David Kim',
    avatar: '👨🏻‍🔧',
    zoneAssigned: 'ZONE-C',
    currentTask: 'Bulk Staging #BATCH-ZONE-C-4ORD',
    currentOrderId: 'ORD-9008',
    status: 'PICKING',
    tasksCompletedToday: 16,
    speedRating: 3.1,
    currentAisle: 'C2',
  },
  {
    id: 'PICKER-05',
    name: 'Jamal Ortiz',
    avatar: '👨🏾‍💼',
    zoneAssigned: 'ZONE-D',
    currentTask: 'QC Staging & Quarantined Batch',
    status: 'IDLE',
    tasksCompletedToday: 12,
    speedRating: 3.0,
    currentAisle: 'D1',
  },
];

const RAW_PRODUCTS_DEF = [
  // 1. Electronics & Robotics (14 items)
  { sku: 'SKU-ELE-001', name: 'STM32 Microcontroller Core Board', cat: 'Electronics & Robotics', unit: 'pcs', stock: 120, res: 40, lead: 4, cost: 24.5, mean: 15, var: 0.25, zone: 'ZONE-A', aisle: 'A1', rack: 'R1', bin: 'B1', subs: ['SKU-ELE-002'] },
  { sku: 'SKU-ELE-002', name: 'ESP32 Dual-Core WiFi/BLE Module', cat: 'Electronics & Robotics', unit: 'pcs', stock: 85, res: 15, lead: 3, cost: 8.9, mean: 20, var: 0.3, zone: 'ZONE-A', aisle: 'A1', rack: 'R1', bin: 'B1', subs: ['SKU-ELE-001'] },
  { sku: 'SKU-ELE-003', name: 'High-Torque NEMA 17 Stepper Motor', cat: 'Electronics & Robotics', unit: 'pcs', stock: 6, res: 6, lead: 7, cost: 38.0, mean: 8, var: 0.35, zone: 'ZONE-A', aisle: 'A1', rack: 'R1', bin: 'B2', subs: ['SKU-ELE-004'] }, // Scarce / Contention item!
  { sku: 'SKU-ELE-004', name: 'NEMA 23 Heavy Precision Stepper', cat: 'Electronics & Robotics', unit: 'pcs', stock: 45, res: 10, lead: 5, cost: 58.0, mean: 6, var: 0.2, zone: 'ZONE-A', aisle: 'A1', rack: 'R1', bin: 'B2', subs: ['SKU-ELE-003'] },
  { sku: 'SKU-ELE-005', name: 'Optical LiDAR Time-of-Flight Sensor', cat: 'Electronics & Robotics', unit: 'pcs', stock: 0, res: 0, lead: 12, cost: 115.0, mean: 4, var: 0.4, zone: 'ZONE-A', aisle: 'A2', rack: 'R1', bin: 'B1', subs: [] }, // Out of stock!
  { sku: 'SKU-ELE-006', name: 'Ultrasonic Distance Sensor Array', cat: 'Electronics & Robotics', unit: 'pcs', stock: 62, res: 18, lead: 4, cost: 14.5, mean: 12, var: 0.25, zone: 'ZONE-A', aisle: 'A2', rack: 'R1', bin: 'B1', subs: [] },
  { sku: 'SKU-ELE-007', name: '24V 15A Industrial Switching Power Supply', cat: 'Electronics & Robotics', unit: 'pcs', stock: 18, res: 14, lead: 6, cost: 68.0, mean: 7, var: 0.3, zone: 'ZONE-A', aisle: 'A2', rack: 'R2', bin: 'B2', subs: ['SKU-ELE-008'] }, // Reorder now!
  { sku: 'SKU-ELE-008', name: '24V 20A Heavy Duty Power Supply', cat: 'Electronics & Robotics', unit: 'pcs', stock: 54, res: 8, lead: 5, cost: 82.0, mean: 5, var: 0.2, zone: 'ZONE-A', aisle: 'A2', rack: 'R2', bin: 'B2', subs: ['SKU-ELE-007'] },
  { sku: 'SKU-ELE-009', name: 'Opto-Isolated 8-Channel Relay Module', cat: 'Electronics & Robotics', unit: 'pcs', stock: 95, res: 20, lead: 4, cost: 18.0, mean: 14, var: 0.2, zone: 'ZONE-A', aisle: 'A3', rack: 'R1', bin: 'B1', subs: [] },
  { sku: 'SKU-ELE-010', name: 'Solid State Relay 40A DC-AC', cat: 'Electronics & Robotics', unit: 'pcs', stock: 40, res: 12, lead: 5, cost: 26.5, mean: 9, var: 0.25, zone: 'ZONE-A', aisle: 'A3', rack: 'R1', bin: 'B1', subs: [] },
  { sku: 'SKU-ELE-011', name: 'Shielded USB-C Industrial Interface Cable 3m', cat: 'Electronics & Robotics', unit: 'pcs', stock: 240, res: 50, lead: 3, cost: 7.5, mean: 35, var: 0.15, zone: 'ZONE-A', aisle: 'A3', rack: 'R2', bin: 'B2', subs: ['SKU-ELE-012'] },
  { sku: 'SKU-ELE-012', name: 'Braided Heavy USB-C Host Cable 5m', cat: 'Electronics & Robotics', unit: 'pcs', stock: 160, res: 30, lead: 3, cost: 11.0, mean: 22, var: 0.2, zone: 'ZONE-A', aisle: 'A3', rack: 'R2', bin: 'B2', subs: ['SKU-ELE-011'] },
  { sku: 'SKU-ELE-013', name: 'Brushless ESC Motor Driver 60A', cat: 'Electronics & Robotics', unit: 'pcs', stock: 7, res: 6, lead: 8, cost: 44.0, mean: 5, var: 0.35, zone: 'ZONE-A', aisle: 'A4', rack: 'R1', bin: 'B1', subs: ['SKU-ELE-014'] }, // Scarce / Reorder!
  { sku: 'SKU-ELE-014', name: 'High-Current ESC Driver 80A Heatsink', cat: 'Electronics & Robotics', unit: 'pcs', stock: 32, res: 4, lead: 6, cost: 65.0, mean: 4, var: 0.25, zone: 'ZONE-A', aisle: 'A4', rack: 'R1', bin: 'B1', subs: ['SKU-ELE-013'] },

  // 2. Industrial Machinery & Tools (10 items)
  { sku: 'SKU-IND-001', name: 'Digital Torque Wrench 1/2" Drive (10-200Nm)', cat: 'Industrial Machinery & Tools', unit: 'pcs', stock: 12, res: 8, lead: 8, cost: 165.0, mean: 4, var: 0.3, zone: 'ZONE-B', aisle: 'B1', rack: 'R1', bin: 'B1', subs: ['SKU-IND-002'] },
  { sku: 'SKU-IND-002', name: 'Pneumatic Impact Wrench Heavy 1/2"', cat: 'Industrial Machinery & Tools', unit: 'pcs', stock: 24, res: 5, lead: 7, cost: 142.0, mean: 3, var: 0.2, zone: 'ZONE-B', aisle: 'B1', rack: 'R1', bin: 'B1', subs: ['SKU-IND-001'] },
  { sku: 'SKU-IND-003', name: 'Carbide End Mill Set 4-Flute (6-pc)', cat: 'Industrial Machinery & Tools', unit: 'sets', stock: 75, res: 22, lead: 5, cost: 89.0, mean: 11, var: 0.25, zone: 'ZONE-B', aisle: 'B1', rack: 'R2', bin: 'B2', subs: [] },
  { sku: 'SKU-IND-004', name: 'Cobalt Drill Bit Index 29-Piece Set', cat: 'Industrial Machinery & Tools', unit: 'sets', stock: 52, res: 14, lead: 4, cost: 64.0, mean: 8, var: 0.2, zone: 'ZONE-B', aisle: 'B1', rack: 'R2', bin: 'B2', subs: [] },
  { sku: 'SKU-IND-005', name: 'Pneumatic Directional Control Valve 24V', cat: 'Industrial Machinery & Tools', unit: 'pcs', stock: 8, res: 7, lead: 10, cost: 74.0, mean: 4, var: 0.4, zone: 'ZONE-B', aisle: 'B2', rack: 'R1', bin: 'B1', subs: ['SKU-IND-006'] }, // Damaged batch!
  { sku: 'SKU-IND-006', name: 'Proportional Flow Valve 24V Aluminum', cat: 'Industrial Machinery & Tools', unit: 'pcs', stock: 28, res: 6, lead: 9, cost: 98.0, mean: 3, var: 0.3, zone: 'ZONE-B', aisle: 'B2', rack: 'R1', bin: 'B1', subs: ['SKU-IND-005'] },
  { sku: 'SKU-IND-007', name: 'Hydraulic Cylinder 50mm Bore 200mm Stroke', cat: 'Industrial Machinery & Tools', unit: 'pcs', stock: 15, res: 5, lead: 14, cost: 240.0, mean: 2, var: 0.3, zone: 'ZONE-B', aisle: 'B2', rack: 'R2', bin: 'B2', subs: [] },
  { sku: 'SKU-IND-008', name: 'Industrial Linear Actuator 12V 1000N', cat: 'Industrial Machinery & Tools', unit: 'pcs', stock: 20, res: 8, lead: 8, cost: 125.0, mean: 3, var: 0.25, zone: 'ZONE-B', aisle: 'B2', rack: 'R2', bin: 'B2', subs: [] },
  { sku: 'SKU-IND-009', name: 'Zinc Plated M8 Flange Nuts (Box of 500)', cat: 'Industrial Machinery & Tools', unit: 'boxes', stock: 110, res: 35, lead: 4, cost: 22.0, mean: 18, var: 0.2, zone: 'ZONE-B', aisle: 'B3', rack: 'R1', bin: 'B1', subs: ['SKU-IND-010'] },
  { sku: 'SKU-IND-010', name: 'Stainless Steel 304 M8 Lock Nuts (Box 500)', cat: 'Industrial Machinery & Tools', unit: 'boxes', stock: 80, res: 20, lead: 5, cost: 34.0, mean: 12, var: 0.2, zone: 'ZONE-B', aisle: 'B3', rack: 'R1', bin: 'B1', subs: ['SKU-IND-009'] },

  // 3. Packaging & Shipping (6 items)
  { sku: 'SKU-PKG-001', name: 'Heavy-Duty Corrugated Carton 16x12x10" (Bundle 25)', cat: 'Packaging & Shipping', unit: 'bdl', stock: 350, res: 90, lead: 3, cost: 32.0, mean: 50, var: 0.15, zone: 'ZONE-C', aisle: 'C1', rack: 'R1', bin: 'B1', subs: ['SKU-PKG-002'] },
  { sku: 'SKU-PKG-002', name: 'Double-Wall Corrugated Master Carton 20x16x14"', cat: 'Packaging & Shipping', unit: 'bdl', stock: 210, res: 45, lead: 3, cost: 48.0, mean: 32, var: 0.2, zone: 'ZONE-C', aisle: 'C1', rack: 'R1', bin: 'B1', subs: ['SKU-PKG-001'] },
  { sku: 'SKU-PKG-003', name: 'Anti-Static Air Bubble Wrap Roll 24"x250ft', cat: 'Packaging & Shipping', unit: 'rolls', stock: 85, res: 25, lead: 4, cost: 42.0, mean: 14, var: 0.25, zone: 'ZONE-C', aisle: 'C1', rack: 'R2', bin: 'B2', subs: ['SKU-PKG-004'] },
  { sku: 'SKU-PKG-004', name: 'Biodegradable Void Fill Kraft Paper Roll', cat: 'Packaging & Shipping', unit: 'rolls', stock: 65, res: 15, lead: 3, cost: 28.0, mean: 12, var: 0.2, zone: 'ZONE-C', aisle: 'C1', rack: 'R2', bin: 'B2', subs: ['SKU-PKG-003'] },
  { sku: 'SKU-PKG-005', name: 'Reinforced Gummed Water-Activated Tape (Pack 6)', cat: 'Packaging & Shipping', unit: 'pk', stock: 140, res: 40, lead: 3, cost: 36.0, mean: 20, var: 0.18, zone: 'ZONE-C', aisle: 'C2', rack: 'R1', bin: 'B1', subs: ['SKU-PKG-006'] },
  { sku: 'SKU-PKG-006', name: 'Heavy Duty Acrylic Packaging Tape 3" (Pack 6)', cat: 'Packaging & Shipping', unit: 'pk', stock: 190, res: 50, lead: 2, cost: 24.0, mean: 28, var: 0.15, zone: 'ZONE-C', aisle: 'C2', rack: 'R1', bin: 'B1', subs: ['SKU-PKG-005'] },

  // 4. Safety & PPE (6 items)
  { sku: 'SKU-SAF-001', name: 'N95 Particulate Industrial Respirator (Box 50)', cat: 'Safety & PPE', unit: 'boxes', stock: 15, res: 12, lead: 6, cost: 45.0, mean: 10, var: 0.3, zone: 'ZONE-C', aisle: 'C2', rack: 'R2', bin: 'B2', subs: ['SKU-SAF-002'] }, // Scarcity candidate
  { sku: 'SKU-SAF-002', name: 'KN95 Industrial Face Mask (Box 50)', cat: 'Safety & PPE', unit: 'boxes', stock: 88, res: 20, lead: 4, cost: 32.0, mean: 15, var: 0.25, zone: 'ZONE-C', aisle: 'C2', rack: 'R2', bin: 'B2', subs: ['SKU-SAF-001'] },
  { sku: 'SKU-SAF-003', name: 'ANSI Z87.1 Anti-Fog Safety Glasses (12-pk)', cat: 'Safety & PPE', unit: 'pk', stock: 120, res: 30, lead: 4, cost: 28.0, mean: 18, var: 0.2, zone: 'ZONE-C', aisle: 'C3', rack: 'R1', bin: 'B1', subs: [] },
  { sku: 'SKU-SAF-004', name: 'Nitrile Chemical Resistant Gloves (Box 100)', cat: 'Safety & PPE', unit: 'boxes', stock: 210, res: 60, lead: 3, cost: 18.5, mean: 35, var: 0.2, zone: 'ZONE-C', aisle: 'C3', rack: 'R1', bin: 'B1', subs: [] },
  { sku: 'SKU-SAF-005', name: 'Full Body Fall Protection Safety Harness', cat: 'Safety & PPE', unit: 'pcs', stock: 22, res: 6, lead: 8, cost: 145.0, mean: 3, var: 0.3, zone: 'ZONE-C', aisle: 'C3', rack: 'R2', bin: 'B2', subs: [] },
  { sku: 'SKU-SAF-006', name: 'Shock-Absorbing Dual Lanyard 6ft', cat: 'Safety & PPE', unit: 'pcs', stock: 35, res: 8, lead: 7, cost: 78.0, mean: 4, var: 0.25, zone: 'ZONE-C', aisle: 'C3', rack: 'R2', bin: 'B2', subs: [] },

  // 5. Automotive & Precision (6 items)
  { sku: 'SKU-AUT-001', name: 'Precision Deep Groove Ball Bearings 608-2RS (10-pk)', cat: 'Automotive & Precision', unit: 'pk', stock: 180, res: 40, lead: 5, cost: 16.0, mean: 25, var: 0.2, zone: 'ZONE-D', aisle: 'D1', rack: 'R1', bin: 'B1', subs: ['SKU-AUT-002'] },
  { sku: 'SKU-AUT-002', name: 'Ceramic Hybrid High-Speed Bearings (10-pk)', cat: 'Automotive & Precision', unit: 'pk', stock: 95, res: 20, lead: 6, cost: 38.0, mean: 14, var: 0.25, zone: 'ZONE-D', aisle: 'D1', rack: 'R1', bin: 'B1', subs: ['SKU-AUT-001'] },
  { sku: 'SKU-AUT-003', name: 'AC Servo Motor 750W 2.4Nm 3000RPM', cat: 'Automotive & Precision', unit: 'pcs', stock: 5, res: 4, lead: 12, cost: 380.0, mean: 2, var: 0.35, zone: 'ZONE-D', aisle: 'D1', rack: 'R2', bin: 'B2', subs: ['SKU-AUT-004'] },
  { sku: 'SKU-AUT-004', name: 'AC Servo Motor 1000W 3.2Nm High Torque', cat: 'Automotive & Precision', unit: 'pcs', stock: 14, res: 2, lead: 10, cost: 490.0, mean: 1.5, var: 0.2, zone: 'ZONE-D', aisle: 'D1', rack: 'R2', bin: 'B2', subs: ['SKU-AUT-003'] },
  { sku: 'SKU-AUT-005', name: 'Industrial Planetary Gearbox 10:1 Ratio', cat: 'Automotive & Precision', unit: 'pcs', stock: 12, res: 6, lead: 9, cost: 210.0, mean: 2.5, var: 0.3, zone: 'ZONE-D', aisle: 'D2', rack: 'R1', bin: 'B1', subs: [] },
  { sku: 'SKU-AUT-006', name: 'Flexible Jaw Shaft Coupling 14mm-19mm', cat: 'Automotive & Precision', unit: 'pcs', stock: 70, res: 18, lead: 4, cost: 15.0, mean: 10, var: 0.2, zone: 'ZONE-D', aisle: 'D2', rack: 'R2', bin: 'B2', subs: [] },
];

export function generateInitialProducts(): Product[] {
  return RAW_PRODUCTS_DEF.map((raw) => {
    const usage = generate30DayUsage(raw.mean, raw.var);
    const { mean, stdDev } = calculateMeanAndStdDev(usage);
    const historicalUsage = usage.map((qty, idx) => ({ day: idx + 1, qty }));

    const dummyProd: Product = {
      sku: raw.sku,
      name: raw.name,
      category: raw.cat as any,
      unit: raw.unit,
      currentStock: raw.stock,
      reservedStock: raw.res,
      availableStock: Math.max(0, raw.stock - raw.res),
      reorderPoint: 0,
      safetyStock: 0,
      avgDailyUsage: mean,
      stdDevDailyUsage: stdDev,
      leadTimeDays: raw.lead,
      zoneId: raw.zone,
      aisle: raw.aisle,
      rack: raw.rack,
      bin: raw.bin,
      unitCost: raw.cost,
      damagedQuarantinedQty: raw.sku === 'SKU-IND-005' ? 4 : 0, // Seed 1 damaged batch on SKU-IND-005
      substituteSkus: raw.subs,
      historicalDailyUsage: historicalUsage,
      isReorderNow: false,
      isOutOfStock: false,
      suggestedReorderQty: 0,
    };

    const reorderEvaluation = evaluateProductReorder(dummyProd);

    return {
      ...dummyProd,
      reorderPoint: reorderEvaluation.reorderPoint,
      safetyStock: reorderEvaluation.safetyStock,
      isReorderNow: reorderEvaluation.isReorderNow,
      isOutOfStock: reorderEvaluation.isOutOfStock,
      suggestedReorderQty: reorderEvaluation.suggestedReorderQty,
    };
  });
}

export function generateInitialOrders(products: Product[]): Order[] {
  const productMap = new Map(products.map((p) => [p.sku, p]));
  const simulatedTime = INITIAL_SIMULATED_TIME;

  const rawOrdersDef = [
    // --- DISPATCHED Orders ---
    {
      id: 'ORD-9001',
      customer: 'Apex Robotics Corp',
      tier: 'VIP' as const,
      status: 'DISPATCHED' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 2450,
      penalty: 450,
      promisedHours: -2.5,
      items: [{ sku: 'SKU-ELE-001', qty: 20 }, { sku: 'SKU-ELE-011', qty: 40 }],
      notes: 'Shipped via Express Priority Logistics',
    },
    {
      id: 'ORD-9002',
      customer: 'Titan Fabrication Ltd',
      tier: 'Standard' as const,
      status: 'DISPATCHED' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 1820,
      penalty: 200,
      promisedHours: -1.0,
      items: [{ sku: 'SKU-IND-003', qty: 10 }, { sku: 'SKU-IND-009', qty: 15 }],
      notes: 'Standard dock delivery dispatched on schedule',
    },

    // --- QUALITY CHECK Orders ---
    {
      id: 'ORD-9003',
      customer: 'BioShield Medical Systems',
      tier: 'VIP' as const,
      status: 'QUALITY_CHECK' as const,
      alloc: 'FULL' as const,
      allowPartial: false,
      val: 3890,
      penalty: 800,
      promisedHours: 1.5, // Urgent!
      items: [{ sku: 'SKU-SAF-001', qty: 8 }, { sku: 'SKU-SAF-003', qty: 24 }, { sku: 'SKU-SAF-004', qty: 30 }],
      notes: 'Medical device assembly safety gear. Strict QC required.',
    },
    {
      id: 'ORD-9004',
      customer: 'Omega Drive Solutions',
      tier: 'Standard' as const,
      status: 'QUALITY_CHECK' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 1450,
      penalty: 150,
      promisedHours: 3.2,
      items: [{ sku: 'SKU-IND-005', qty: 4 }, { sku: 'SKU-IND-006', qty: 4 }], // Candidates for Damaged Exception demo!
      notes: 'Final valve pressure testing stage in QC',
    },

    // --- PACKING Orders ---
    {
      id: 'ORD-9005',
      customer: 'Hyperion Automation',
      tier: 'VIP' as const,
      status: 'PACKING' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 4200,
      penalty: 950,
      promisedHours: 2.0, // High urgency
      items: [{ sku: 'SKU-AUT-003', qty: 2 }, { sku: 'SKU-AUT-005', qty: 4 }, { sku: 'SKU-AUT-006', qty: 10 }],
      notes: 'Heavy crate packing with shock dampeners',
    },
    {
      id: 'ORD-9006',
      customer: 'Northwest Packaging Co',
      tier: 'New' as const,
      status: 'PACKING' as const,
      alloc: 'FULL' as const,
      allowPartial: false,
      val: 840,
      penalty: 80,
      promisedHours: 5.5,
      items: [{ sku: 'SKU-PKG-001', qty: 15 }, { sku: 'SKU-PKG-005', qty: 10 }],
      notes: 'First-time customer fulfillment',
    },

    // --- PICKING Orders ---
    {
      id: 'ORD-9007',
      customer: 'Quantum Dynamics Inc',
      tier: 'VIP' as const,
      status: 'PICKING' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 5120,
      penalty: 1200,
      promisedHours: 1.2, // Critical Urgency!
      items: [{ sku: 'SKU-ELE-007', qty: 6 }, { sku: 'SKU-ELE-009', qty: 12 }, { sku: 'SKU-ELE-010', qty: 8 }],
      notes: 'Active pick list assigned to Sarah Chen (Zone A)',
    },
    {
      id: 'ORD-9008',
      customer: 'Matrix Heavy Industries',
      tier: 'Standard' as const,
      status: 'PICKING' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 2680,
      penalty: 300,
      promisedHours: 4.0,
      items: [{ sku: 'SKU-IND-001', qty: 4 }, { sku: 'SKU-IND-004', qty: 8 }],
      notes: 'Pick list assigned to Marcus Vance (Zone B)',
    },
    {
      id: 'ORD-9009',
      customer: 'Vanguard Precision Aero',
      tier: 'VIP' as const,
      status: 'PICKING' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 3900,
      penalty: 850,
      promisedHours: 2.8,
      items: [{ sku: 'SKU-AUT-001', qty: 25 }, { sku: 'SKU-AUT-002', qty: 15 }],
      notes: 'Pick list assigned to Elena Rostova (Zone B)',
    },

    // --- ALLOCATED Orders (Full & Partial & Backordered) ---
    // Scarcity battle group for SKU-ELE-003 (NEMA 17 Stepper: only 6 available units vs 14 requested total)
    {
      id: 'ORD-9010',
      customer: 'Solaris Robotics LLC',
      tier: 'VIP' as const,
      status: 'ALLOCATED' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 3200,
      penalty: 700,
      promisedHours: 2.5, // VIP high priority
      items: [{ sku: 'SKU-ELE-003', qty: 4 }, { sku: 'SKU-ELE-002', qty: 10 }],
      notes: 'Competitor for SKU-ELE-003: Allocated 4/4 units (Full Ship)',
    },
    {
      id: 'ORD-9011',
      customer: 'Kestrel Mechatronics',
      tier: 'Standard' as const,
      status: 'ALLOCATED' as const,
      alloc: 'PARTIAL' as const,
      allowPartial: true,
      val: 1650,
      penalty: 250,
      promisedHours: 3.5,
      items: [{ sku: 'SKU-ELE-003', qty: 3 }, { sku: 'SKU-ELE-011', qty: 20 }], // Receives 2/3 units (67-70% partial rule)
      notes: 'Competitor for SKU-ELE-003: Recommended Partial Ship (2/3 units)',
    },
    {
      id: 'ORD-9012',
      customer: 'AeroDrone Startups',
      tier: 'New' as const,
      status: 'ALLOCATED' as const,
      alloc: 'BACKORDERED' as const,
      allowPartial: false,
      val: 920,
      penalty: 50,
      promisedHours: 7.0,
      items: [{ sku: 'SKU-ELE-003', qty: 7 }], // 0 units left, hold for full or substitute with NEMA 23
      notes: 'Competitor for SKU-ELE-003: Recommend Substitute with SKU-ELE-004',
    },

    // Scarcity battle group for SKU-SAF-001 (Respirators: only 3 available units vs 10 requested)
    {
      id: 'ORD-9013',
      customer: 'Guardian Safety Gear',
      tier: 'VIP' as const,
      status: 'ALLOCATED' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 2100,
      penalty: 500,
      promisedHours: 1.8,
      items: [{ sku: 'SKU-SAF-001', qty: 3 }, { sku: 'SKU-SAF-002', qty: 15 }],
      notes: 'Allocated full remaining stock of SKU-SAF-001',
    },
    {
      id: 'ORD-9014',
      customer: 'Delta Works Maintenance',
      tier: 'Standard' as const,
      status: 'ALLOCATED' as const,
      alloc: 'BACKORDERED' as const,
      allowPartial: true,
      val: 780,
      penalty: 100,
      promisedHours: 6.0,
      items: [{ sku: 'SKU-SAF-001', qty: 7 }],
      notes: 'Starvation candidate: Waiting 4.5 hours. Recommended substitution with KN95',
    },

    // Additional Allocated Orders
    {
      id: 'ORD-9015',
      customer: 'Apex Machining Labs',
      tier: 'Standard' as const,
      status: 'ALLOCATED' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 1750,
      penalty: 200,
      promisedHours: 4.5,
      items: [{ sku: 'SKU-IND-009', qty: 12 }, { sku: 'SKU-IND-003', qty: 6 }],
      notes: 'Ready for batch pick assignment',
    },
    {
      id: 'ORD-9016',
      customer: 'Falcon Logistics Fleet',
      tier: 'VIP' as const,
      status: 'ALLOCATED' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 3100,
      penalty: 650,
      promisedHours: 3.0,
      items: [{ sku: 'SKU-PKG-002', qty: 15 }, { sku: 'SKU-PKG-003', qty: 10 }],
      notes: 'Bulk cartons allocated from Zone C',
    },
    {
      id: 'ORD-9017',
      customer: 'Cybernetic Prosthetics',
      tier: 'VIP' as const,
      status: 'ALLOCATED' as const,
      alloc: 'FULL' as const,
      allowPartial: true,
      val: 4800,
      penalty: 1100,
      promisedHours: 2.1,
      items: [{ sku: 'SKU-ELE-002', qty: 25 }, { sku: 'SKU-ELE-006', qty: 10 }],
      notes: 'High value precision sensors order',
    },

    // --- INVENTORY CHECKED Orders ---
    {
      id: 'ORD-9018',
      customer: 'Zenith Energy Solutions',
      tier: 'Standard' as const,
      status: 'INVENTORY_CHECKED' as const,
      alloc: 'UNALLOCATED' as const,
      allowPartial: true,
      val: 1980,
      penalty: 220,
      promisedHours: 5.0,
      items: [{ sku: 'SKU-ELE-008', qty: 4 }, { sku: 'SKU-ELE-010', qty: 6 }],
      notes: 'Inventory verification passed, queuing allocation',
    },
    {
      id: 'ORD-9019',
      customer: 'Pioneer Toolworks',
      tier: 'New' as const,
      status: 'INVENTORY_CHECKED' as const,
      alloc: 'UNALLOCATED' as const,
      allowPartial: false,
      val: 640,
      penalty: 60,
      promisedHours: 8.0,
      items: [{ sku: 'SKU-IND-004', qty: 5 }],
      notes: 'Standard stock verification in progress',
    },
    {
      id: 'ORD-9020',
      customer: 'AeroSpace Components Int',
      tier: 'VIP' as const,
      status: 'INVENTORY_CHECKED' as const,
      alloc: 'UNALLOCATED' as const,
      allowPartial: true,
      val: 5400,
      penalty: 1300,
      promisedHours: 1.0, // Past due / Critical danger!
      items: [{ sku: 'SKU-AUT-004', qty: 2 }, { sku: 'SKU-AUT-005', qty: 2 }],
      notes: 'Urgent VIP order queuing immediate greedy allocation',
    },

    // --- PRIORITY ASSIGNED Orders ---
    {
      id: 'ORD-9021',
      customer: 'BlueWave Microelectronics',
      tier: 'VIP' as const,
      status: 'PRIORITY_ASSIGNED' as const,
      alloc: 'UNALLOCATED' as const,
      allowPartial: true,
      val: 3350,
      penalty: 750,
      promisedHours: 2.4,
      items: [{ sku: 'SKU-ELE-001', qty: 15 }, { sku: 'SKU-ELE-012', qty: 20 }],
      notes: 'Scored Critical (0.86), routed to inventory checker',
    },
    {
      id: 'ORD-9022',
      customer: 'Precision Dynamics Corp',
      tier: 'Standard' as const,
      status: 'PRIORITY_ASSIGNED' as const,
      alloc: 'UNALLOCATED' as const,
      allowPartial: true,
      val: 1200,
      penalty: 120,
      promisedHours: 6.5,
      items: [{ sku: 'SKU-IND-010', qty: 8 }],
      notes: 'Scored Medium (0.52)',
    },
    {
      id: 'ORD-9023',
      customer: 'Omega Marine Systems',
      tier: 'New' as const,
      status: 'PRIORITY_ASSIGNED' as const,
      alloc: 'UNALLOCATED' as const,
      allowPartial: false,
      val: 850,
      penalty: 70,
      promisedHours: 9.0,
      items: [{ sku: 'SKU-SAF-006', qty: 4 }],
      notes: 'Scored Low (0.34)',
    },

    // --- ORDER CREATED (Fresh Ingest) Orders ---
    {
      id: 'ORD-9024',
      customer: 'Sierra Defense Tech',
      tier: 'VIP' as const,
      status: 'ORDER_CREATED' as const,
      alloc: 'UNALLOCATED' as const,
      allowPartial: true,
      val: 6800,
      penalty: 1500,
      promisedHours: 1.5,
      items: [{ sku: 'SKU-ELE-007', qty: 8 }, { sku: 'SKU-AUT-003', qty: 1 }],
      notes: 'Freshly ingested via EDI Gateway',
    },
    {
      id: 'ORD-9025',
      customer: 'Summit Mechanical Services',
      tier: 'Standard' as const,
      status: 'ORDER_CREATED' as const,
      alloc: 'UNALLOCATED' as const,
      allowPartial: true,
      val: 1420,
      penalty: 160,
      promisedHours: 7.2,
      items: [{ sku: 'SKU-IND-002', qty: 3 }, { sku: 'SKU-IND-007', qty: 2 }],
      notes: 'Awaiting priority engine scoring pass',
    },
    {
      id: 'ORD-9026',
      customer: 'Harbor Freight Solutions',
      tier: 'New' as const,
      status: 'ORDER_CREATED' as const,
      alloc: 'UNALLOCATED' as const,
      allowPartial: true,
      val: 520,
      penalty: 40,
      promisedHours: 12.0,
      items: [{ sku: 'SKU-PKG-006', qty: 12 }],
      notes: 'Standard e-commerce batch ingestion',
    },
    {
      id: 'ORD-9027',
      customer: 'Tesla Gigafactory Supplier',
      tier: 'VIP' as const,
      status: 'ORDER_CREATED' as const,
      alloc: 'UNALLOCATED' as const,
      allowPartial: true,
      val: 8900,
      penalty: 2000,
      promisedHours: 0.8, // Super Critical Rush Order!
      items: [{ sku: 'SKU-ELE-003', qty: 4 }, { sku: 'SKU-AUT-004', qty: 3 }],
      notes: 'VIP Urgent Expedited Request',
    },
    {
      id: 'ORD-9028',
      customer: 'Nordic Cleanroom Systems',
      tier: 'Standard' as const,
      status: 'ORDER_CREATED' as const,
      alloc: 'UNALLOCATED' as const,
      allowPartial: true,
      val: 2250,
      penalty: 310,
      promisedHours: 4.8,
      items: [{ sku: 'SKU-SAF-004', qty: 25 }, { sku: 'SKU-PKG-003', qty: 8 }],
      notes: 'Cleanroom consumables recurring order',
    },
  ];

  // Batch min-max calculation
  const batchBounds = {
    minValue: Math.min(...rawOrdersDef.map((o) => o.val)),
    maxValue: Math.max(...rawOrdersDef.map((o) => o.val)),
    minPenalty: Math.min(...rawOrdersDef.map((o) => o.penalty)),
    maxPenalty: Math.max(...rawOrdersDef.map((o) => o.penalty)),
  };

  return rawOrdersDef.map((raw) => {
    const promisedDate = new Date(
      new Date(simulatedTime).getTime() + raw.promisedHours * 60 * 60 * 1000
    ).toISOString();
    const createdDate = new Date(
      new Date(simulatedTime).getTime() - 3 * 60 * 60 * 1000
    ).toISOString();

    const starvationHours = raw.id === 'ORD-9014' ? 4.5 : 0;

    const priorityBreakdown = calculateOrderPriority(
      {
        customerTier: raw.tier,
        orderValue: raw.val,
        penaltyRisk: raw.penalty,
        promisedShipDate: promisedDate,
      },
      batchBounds,
      simulatedTime,
      starvationHours
    );

    const items = raw.items.map((it) => {
      const prod = productMap.get(it.sku);
      const isAllocated = ['ALLOCATED', 'PICKING', 'PACKING', 'QUALITY_CHECK', 'DISPATCHED'].includes(
        raw.status
      );

      let allocatedQty = 0;
      let itemStatus: any = 'PENDING';

      if (isAllocated) {
        if (raw.alloc === 'FULL') {
          allocatedQty = it.qty;
          itemStatus = 'ALLOCATED_FULL';
        } else if (raw.alloc === 'PARTIAL') {
          allocatedQty = Math.max(1, Math.floor(it.qty * 0.7));
          itemStatus = 'ALLOCATED_PARTIAL';
        } else if (raw.alloc === 'BACKORDERED') {
          allocatedQty = 0;
          itemStatus = 'BACKORDERED';
        }
      }

      return {
        sku: it.sku,
        productName: prod?.name || it.sku,
        requestedQty: it.qty,
        allocatedQty,
        pickedQty: ['PACKING', 'QUALITY_CHECK', 'DISPATCHED'].includes(raw.status) ? allocatedQty : 0,
        status: itemStatus,
      };
    });

    const timeline: OrderTimelineEvent[] = [
      {
        id: `evt-${raw.id}-1`,
        timestamp: createdDate,
        simulatedTime: '07:00 AM',
        fromStatus: undefined,
        toStatus: 'ORDER_CREATED',
        actor: 'SYSTEM_ENGINE',
        reason: `Order ingested via API from customer ${raw.customer}. Total Value: $${raw.val.toLocaleString()}`,
      },
    ];

    if (raw.status !== 'ORDER_CREATED') {
      timeline.push({
        id: `evt-${raw.id}-2`,
        timestamp: new Date(new Date(createdDate).getTime() + 15 * 60000).toISOString(),
        simulatedTime: '07:15 AM',
        fromStatus: 'ORDER_CREATED',
        toStatus: 'PRIORITY_ASSIGNED' as const,
        actor: 'SYSTEM_ENGINE' as const,
        reason: `Multi-factor priority scored ${priorityBreakdown.finalScore} (${priorityBreakdown.tier}). Urgency: ${priorityBreakdown.slaUrgencyScore}, Tier Weight: ${priorityBreakdown.customerTierWeight}.`,
      });
    }

    if (
      ['INVENTORY_CHECKED', 'ALLOCATED', 'PICKING', 'PACKING', 'QUALITY_CHECK', 'DISPATCHED'].includes(
        raw.status
      )
    ) {
      timeline.push({
        id: `evt-${raw.id}-3`,
        timestamp: new Date(new Date(createdDate).getTime() + 30 * 60000).toISOString(),
        simulatedTime: '07:30 AM',
        fromStatus: 'PRIORITY_ASSIGNED',
        toStatus: 'INVENTORY_CHECKED' as const,
        actor: 'SYSTEM_ENGINE' as const,
        reason: `SKU availability scanned across active warehouse zones. Stock reserved.`,
      });
    }

    if (['ALLOCATED', 'PICKING', 'PACKING', 'QUALITY_CHECK', 'DISPATCHED'].includes(raw.status)) {
      timeline.push({
        id: `evt-${raw.id}-4`,
        timestamp: new Date(new Date(createdDate).getTime() + 45 * 60000).toISOString(),
        simulatedTime: '07:45 AM',
        fromStatus: 'INVENTORY_CHECKED',
        toStatus: 'ALLOCATED' as const,
        actor: 'SYSTEM_ENGINE' as const,
        reason: `Allocation completed with status ${raw.alloc}. ${
          raw.alloc === 'PARTIAL'
            ? 'Partial shipment recommended (meets 70% threshold).'
            : raw.alloc === 'BACKORDERED'
            ? 'Scarce inventory held or queued for replenishment.'
            : 'Full stock allocated greedily.'
        }`,
      });
    }

    if (['PICKING', 'PACKING', 'QUALITY_CHECK', 'DISPATCHED'].includes(raw.status)) {
      timeline.push({
        id: `evt-${raw.id}-5`,
        timestamp: new Date(new Date(createdDate).getTime() + 75 * 60000).toISOString(),
        simulatedTime: '08:15 AM',
        fromStatus: 'ALLOCATED',
        toStatus: 'PICKING' as const,
        actor: 'PICKER_ACTION' as const,
        actorName: 'Marcus Vance',
        reason: `Pick batch generated and route optimized. Picking underway.`,
      });
    }

    if (['PACKING', 'QUALITY_CHECK', 'DISPATCHED'].includes(raw.status)) {
      timeline.push({
        id: `evt-${raw.id}-6`,
        timestamp: new Date(new Date(createdDate).getTime() + 105 * 60000).toISOString(),
        simulatedTime: '08:45 AM',
        fromStatus: 'PICKING',
        toStatus: 'PACKING' as const,
        actor: 'OPERATOR_OVERRIDE' as const,
        actorName: 'Packing Station 3',
        reason: `Items picked, scanned, and packed into master cartons.`,
      });
    }

    if (['QUALITY_CHECK', 'DISPATCHED'].includes(raw.status)) {
      timeline.push({
        id: `evt-${raw.id}-7`,
        timestamp: new Date(new Date(createdDate).getTime() + 120 * 60000).toISOString(),
        simulatedTime: '09:00 AM',
        fromStatus: 'PACKING',
        toStatus: 'QUALITY_CHECK' as const,
        actor: 'QC_INSPECTOR' as const,
        actorName: 'Elena Rostova',
        reason: `Quality control inspection initiated. Barcodes and quantities verified.`,
      });
    }

    if (raw.status === 'DISPATCHED') {
      timeline.push({
        id: `evt-${raw.id}-8`,
        timestamp: new Date(new Date(createdDate).getTime() + 140 * 60000).toISOString(),
        simulatedTime: '09:20 AM',
        fromStatus: 'QUALITY_CHECK',
        toStatus: 'DISPATCHED' as const,
        actor: 'SYSTEM_ENGINE' as const,
        reason: `Order dispatched on dock bay #4. Stock decremented from physical inventory. Tracking generated.`,
      });
    }

    return {
      id: raw.id,
      customerName: raw.customer,
      customerTier: raw.tier,
      items,
      orderValue: raw.val,
      penaltyRisk: raw.penalty,
      promisedShipDate: promisedDate,
      createdAt: createdDate,
      status: raw.status,
      allocationStatus: raw.alloc,
      allowPartialShipment: raw.allowPartial,
      priorityScore: priorityBreakdown.finalScore,
      priorityBreakdown,
      timeline,
      notes: raw.notes,
    };
  });
}

export const INITIAL_EVENT_LOGS: EventLog[] = [
  {
    id: 'LOG-001',
    timestamp: '2026-08-18T09:55:00.000Z',
    simulatedTime: '09:55 AM',
    type: 'SCARCITY_CONFLICT',
    severity: 'warning',
    title: 'Scarcity Contention Detected on SKU-ELE-003',
    description: 'Demand (14 units) across 3 orders exceeds available physical stock (6 units). Deficit: 8 units.',
    decisionReason: 'Greedy allocation assigned 4 units to VIP order #ORD-9010 (Priority 0.88), recommended 2 units Partial Ship to #ORD-9011 (Priority 0.64), and recommended SKU-ELE-004 Substitution to #ORD-9012.',
    orderId: 'ORD-9010',
    sku: 'SKU-ELE-003',
    actor: 'SYSTEM_DECISION_ENGINE',
  },
  {
    id: 'LOG-002',
    timestamp: '2026-08-18T09:50:00.000Z',
    simulatedTime: '09:50 AM',
    type: 'STARVATION_ESCALATION',
    severity: 'info',
    title: 'Starvation Guard Protection Activated for #ORD-9014',
    description: 'Order #ORD-9014 has been waiting 4.5 hours with SLA deadline in < 6h. Priority escalated by +0.20 boost.',
    decisionReason: 'Prevented persistent starvation caused by newly arriving VIP orders. Promoted to top of Zone C queue.',
    orderId: 'ORD-9014',
    sku: 'SKU-SAF-001',
    actor: 'STARVATION_ENGINE',
  },
  {
    id: 'LOG-003',
    timestamp: '2026-08-18T09:42:00.000Z',
    simulatedTime: '09:42 AM',
    type: 'REORDER_TRIGGER',
    severity: 'warning',
    title: 'Replenishment Triggered for SKU-ELE-007',
    description: 'Available stock (4 units) fell below statistical Reorder Point (28 units). Safety stock buffer at risk.',
    decisionReason: 'Generated suggested PO of 176 units based on EOQ 30-day coverage model (d̄=7.0/day, L=6 days, SS=14 units).',
    sku: 'SKU-ELE-007',
    actor: 'REORDER_ENGINE',
  },
  {
    id: 'LOG-004',
    timestamp: '2026-08-18T09:30:00.000Z',
    simulatedTime: '09:30 AM',
    type: 'CONGESTION_ALERT',
    severity: 'warning',
    title: 'Zone B Aisle B1 Picker Congestion',
    description: '2 active pickers (Marcus Vance & Elena Rostova) operating concurrently in Aisle B1.',
    decisionReason: 'Dynamic routing suggested delaying batch #BATCH-ZONE-B-1ORD or rerouting step sequence.',
    actor: 'PICKING_ROUTER',
  },
  {
    id: 'LOG-005',
    timestamp: '2026-08-18T09:20:00.000Z',
    simulatedTime: '09:20 AM',
    type: 'DISPATCH_COMPLETED',
    severity: 'success',
    title: 'Order #ORD-9001 Dispatched On-Time',
    description: 'VIP order for Apex Robotics Corp shipped 2.5 hours ahead of SLA deadline. Total value: $2,450.',
    decisionReason: 'All 20x STM32 and 40x USB-C cables inspected and palletized with zero defect score.',
    orderId: 'ORD-9001',
    actor: 'DISPATCH_HUB',
  },
];
