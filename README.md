# 🚢 FlowDock — Smart Warehouse Operations & Fulfillment Command Center

[![Next.js](https://img.shields.io/badge/Next.js-16.3-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)
[![Recharts](https://img.shields.io/badge/Recharts-2.x-22c55e?style=flat-square)](https://recharts.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](https://opensource.org/licenses/MIT)

> **FlowDock** is an intelligent decision-support system and operations command center for modern warehouse facilities. Every screen explicitly surfaces the system's reasoning about trade-offs (priority, stock scarcity, starvation guards, cascading exceptions) and provides human-in-the-loop overrides with an immutable audit trail.

---

## 🎯 GitHub Short Description (For Repository About Section)

```text
FlowDock — Smart Warehouse Operations Command Center with multi-factor order prioritization, greedy scarce stock allocation, starvation guard protection, Gaussian safety stock math, and cascading exception audit trails.
```

---

## 🌟 Core Highlights & Decision Algorithms

### 1. 🧮 Multi-Factor Order Priority Engine (`/lib/engine/priority-engine.ts`)
Dynamic priority scoring with batch min-max normalization and explainable formula decomposition:
$$\text{Priority Score} = (0.35 \times \text{SLA Urgency}) + (0.25 \times \text{Customer Tier Weight}) + (0.20 \times \text{Order Value Norm}) + (0.20 \times \text{Penalty Risk Norm})$$

- **SLA Urgency**: Exponential time-decay urgency with **hard Critical override** for overdue orders.
- **Customer Tier Weights**: `VIP = 1.0`, `Standard = 0.6`, `New = 0.4`.
- **Starvation Guard**: Automatically escalates orders waiting $\ge 4\text{ hours}$ with impending deadlines ($< 8\text{h}$) with a $+0.20$ boost to prevent perpetual skipping by rush orders.

---

### 2. ⚡ Scarce Inventory Allocation & Trade-Off Resolver (`/lib/engine/allocation-engine.ts`)
When total requested quantity across pending orders exceeds physical available stock:
- **Greedy Priority Allocation**: Prioritizes highest-ranked orders first.
- **70% Threshold Partial-Ship Rule**: Recommends Partial Shipment if available stock satisfies $\ge 70\%$ of an order (and customer is not *New*).
- **Automated Substitution Routing**: Checks compatible alternate SKUs (e.g. NEMA 17 $\leftrightarrow$ NEMA 23, Respirators $\leftrightarrow$ Face Masks).
- **Operator Override**: One-click manual quantity adjustments with mandatory reason logging.

---

### 3. 📊 Statistical Reorder Point & Safety Stock (`/lib/engine/reorder-engine.ts`)
Gaussian Z-distribution 95% Cycle Service Level calculation:
$$\text{Safety Stock } (SS) = Z(0.95 = 1.645) \times \sigma_d \times \sqrt{L}$$
$$\text{Reorder Point } (ROP) = (\bar{d} \times L) + SS$$

- Suggested EOQ 30-day coverage replenishment.
- Reorder Math Modal featuring interactive 30-day historical usage bar charts and one-click Purchase Order placement.

---

### 4. 🗺️ Picking Route Heuristics & Congestion Radar (`/lib/engine/picking-engine.ts`)
- Multi-order zone batching sorted by bin pick sequence.
- Interactive warehouse route visualizer with coordinates for Zones A, B, C, D.
- Aisle congestion monitoring flagging bottlenecks when multiple pickers overlap the same aisle concurrently.

---

### 5. ⚠️ Damaged Item Exception & Cascading Ripple Solver (`/lib/engine/exception-engine.ts`)
- Allows operators to flag damaged items during Packing or Quality Check.
- Quarantines stock, triggers auto-substitution/partial ship re-evaluation, and computes cascading re-allocation impacts on all other downstream orders.

---

### 6. 🔄 Strict 8-Stage Workflow State Machine (`/lib/engine/state-store.ts`)
$$\text{Created} \rightarrow \text{Priority Scored} \rightarrow \text{Stock Verified} \rightarrow \text{Allocated} \rightarrow \text{Picking} \rightarrow \text{Packing} \rightarrow \text{Quality Check} \rightarrow \text{Dispatched}$$
- Decrements physical inventory upon dispatch.
- Every state transition is recorded with timestamp, triggering actor, and detailed reason.

---

## 🖥️ Application Screens

1. **Command Center (Dashboard)**: High-level KPI cards, live decision feed ticker, active bottleneck alerts, and Scarcity Arena widget.
2. **Order Management**: Sortable & filterable 28+ order matrix with clickable computed priority badges and 8-stage timeline drawer.
3. **Inventory & Stock Monitor**: 42 catalogued SKUs across 5 categories with stock health badges, quarantine counters, and Statistical Reorder Math modals.
4. **Allocation & Scarcity Arena**: Dedicated conflict arena showing contested SKUs, visual deficit bars, starvation guard badges, and manual operator override controls.
5. **Picking & Packing Hub**: 5-column Kanban board, staff pickers roster with speed ratings, interactive warehouse route mini-map, and QC defect report triggers.
6. **Operational Analytics**: Recharts Cycle Times vs target thresholds (highlighting Packing bottleneck), Fulfillment Funnel velocity, Top Stockout SKUs revenue risk, and SLA compliance trendline.
7. **Decision Audit Trail**: Searchable immutable chronological record of every automated algorithmic decision and JSON metrics payload.

---

## 🎮 Interactive Demo Scenarios

In the top header bar, use the **Demo Scenarios** dropdown:
- **Scenario 1: Scarcity Contention Battle** (`SKU-ELE-003` NEMA 17 Steppers: 6 available vs 14 requested across 3 competing orders).
- **Scenario 2: Damaged Item QC Cascade** (Quarantines valve batch in QC on `#ORD-9004` and ripples re-allocations across downstream orders).
- **Scenario 3: VIP Rush Order** (Ingests a $\$9,500$ rush order with a 45-minute SLA deadline for instant priority escalation).

---

## 🛠️ Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS v4 + Lucide Icons + Custom Dark Command Center Design Tokens
- **Charts**: Recharts
- **State/Engine**: In-memory decision engine in `/lib/engine` with API routes

---

## ⚡ Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start development server
npm run dev

# 3. Open browser
http://localhost:3000
```
