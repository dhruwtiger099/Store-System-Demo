<p align="center">
  <img src="./docs/readme-banner.svg" alt="Store Management System — Powered by Botivate" width="100%" />
</p>

<h3 align="center">
  🚀 Powered by <a href="https://botivate.in">Botivate</a>
</h3>

<p align="center">
  <strong>Some pages &amp; workflow redesigned by IT Team</strong>
</p>

<p align="center">
  <a href="https://github.com/dhruwtiger099" target="_blank">
    <img src="./docs/github-badge.svg" alt="GitHub — dhruwtiger099" height="34" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Mode-Demo%20(No%20Env%20%2F%20No%20Login)-0284c7?style=for-the-badge" alt="Demo Mode" />
  <img src="https://img.shields.io/badge/Stack-React%2018%20%7C%20TypeScript%20%7C%20Vite-334155?style=for-the-badge" alt="Tech Stack" />
</p>

---

## Overview

**Store Management System (Store FMS)** is an end-to-end procurement, inventory, store-in, approval, freight, payment, and Tally audit management web application built with **React + TypeScript + Vite + Tailwind CSS**.

This build runs in **Demo Mode** — **no `.env` file, no live Supabase database, and no login screen required**:

- Opens directly to the **Dashboard** as **Demo Admin** with full access to all modules and all 4 firms (`PMPL`, `PURAB`, `PMMPL`, `REFRASYNTH`).
- Uses a `localStorage`-backed mock Supabase client ([mockSupabase.ts](./src/lib/mockSupabase.ts)) pre-seeded with realistic demo data ([demoData.ts](./src/lib/demoData.ts)).
- Click the **Reset Demo Data** button (↺) in the sidebar header anytime to restore the original sample dataset.

---

## Animated Workflow Diagram

<p align="center">
  <img src="./docs/workflow-animation.svg" alt="Animated End-to-End Store & Procurement Workflow" width="100%" />
</p>

---

## Full End-to-End Workflow (Mermaid Flowchart)

```mermaid
flowchart TD
    subgraph S0["Store Operations (Parallel)"]
        SI["Store Issue<br/>(StoreIssue.tsx)"]
        ID["Issue Data<br/>(IssueData.tsx)"]
        INV["Inventory<br/>(Inventory.tsx)"]
        SI --> ID
        ID --> INV
    end

    subgraph S1["Phase 1: Indent & Multi-Level Approvals"]
        CI["1. Create Indent<br/>sets planned1"]
        AI["2. Dept Indent Approval<br/>planned1 & !actual1"]
        VU["3. Vendor Rate Update<br/>3 Quotes (planned2)"]
        TA["4. Technical Approval<br/>Rank L1/L2/L3 (planned3)"]
        RA["5. Management Approval<br/>Select Vendor (planned4)"]
        CI --> AI --> VU
        VU -->|"Three Party"| TA --> RA
        VU -->|"Regular"| RA
    end

    subgraph S2["Phase 2: Purchase Order & Lifting"]
        PPO["6. Pending PO to be Created<br/>po_requred = Yes"]
        CPO["7. Create PO<br/>po_master + PO PDF"]
        POH["8. PO History<br/>Track & Revise POs"]
        GL["9. Lifting<br/>Dispatch from Vendor"]
        RA -->|"sets planned5"| PPO --> CPO --> POH
        CPO --> GL
    end

    subgraph S3["Phase 3: Receiving, Quality & Exceptions"]
        SC["10. Store Check<br/>planned6 & !actual6"]
        HC["11. HOD Check<br/>plannedHod & !actualHod"]
        BNR["14. Bill Not Received<br/>planned11 (Parallel)"]
        RJ["12. Reject For GRN<br/>planned7 (Rejected)"]
        DN["13. Send Debit Note<br/>planned9"]
        GL --> SC
        GL -.->|"Bill Missing"| BNR
        SC --> HC
        HC -->|"Rejected"| RJ --> DN
    end

    subgraph S4["Phase 4: Freight, Payments & Audit"]
        FK["15. Freight Payment<br/>fullkitting"]
        PP["16. Process for Payment<br/>Group Bills & Schedule"]
        MP["17. Make Payment<br/>NEFT / RTGS -> History"]
        AU["18. Audit Data (5 Sub-Stages)<br/>Audit -> Rectify -> Reaudit -> Tally -> Again Audit"]
        GL -.-> FK
        HC -->|"Approved"| PP --> MP
        SC -.-> AU
        MP --> AU
    end

    subgraph S5["Reporting & Admin"]
        DB["Dashboard"]
        PC["DB For PC<br/>Stage-wise Firm Counts"]
        ADM["Administration<br/>Users & Permissions"]
    end
```

### Record Lifecycle Sequence

```mermaid
sequenceDiagram
    participant Indenter
    participant DeptHOD as Dept / HOD
    participant Purchase
    participant Mgmt as Management
    participant Store
    participant Accounts
    participant Auditor

    Indenter->>DeptHOD: Create Indent (planned1)
    DeptHOD->>Purchase: Approve Qty & Vendor Type (actual1, planned2)
    Purchase->>DeptHOD: Enter 3 Vendor Quotes (actual2, planned3)
    DeptHOD->>Mgmt: Rank Vendors L1/L2/L3 (actual3, planned4)
    Mgmt->>Purchase: Approve Vendor & Terms (actual4, planned5)
    Purchase->>Store: Create PO (po_master) & Lift Material (planned6)
    Store->>DeptHOD: Physical Receipt & Damage Check (actual6, plannedHod)
    alt Rejected
        DeptHOD->>Store: Reject For GRN (planned7) & Send Debit Note (planned9)
    else Approved
        DeptHOD->>Accounts: Clear for Payment & Freight (fullkitting)
        Accounts->>Auditor: Schedule & Release Payment (payment_history)
        Auditor->>Auditor: Audit -> Rectify -> Reaudit -> Tally Entry -> Again Audit
    end
```

---

## Stage-by-Stage Workflow Details

Every stage is driven by **`planned*`** (entered queue) and **`actual*`** (completed) timestamp columns, which power both table queues and live sidebar notification badges.

### Store Operations

| # | Sidebar Name | Route | View File | Table | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| - | **Dashboard** | `/` | `Dashboard.tsx` | All | KPI cards, charts, firm filters, quick-add Product / Vendor |
| - | **Store Issue** | `/store-issue` | `StoreIssue.tsx` | `issue` | Create material issue requests from store |
| - | **Issue Data** | `/Issue-data` | `IssueData.tsx` | `issue` | Track & fulfill pending issues (`planned1 && !actual1`) |
| - | **Inventory** | `/inventory` | `Inventory.tsx` | `inventory` | Real-time stock levels (`In Stock`, `Low Stock`, `Out of Stock`) |

### Phase 1 — Indent & Multi-Level Approvals

1. **Create Indent** (`/create-indent` — `CreateIndent.tsx` → `indent`)
   - User submits new indent request(s) with product, quantity, UOM, specifications, firm, area of use, and optional attachment.
   - Auto-generates sequential indent numbers (`SI-XXXX`) and sets **`planned1`**.
2. **Department Indent Approval** (`/approve-indent` — `ApproveIndent.tsx` → `indent`)
   - **Queue:** `planned1` set & `actual1` empty.
   - Approves quantity and assigns vendor type (`Three Party`, `Regular`, `Direct`).
   - Sets **`actual1`** and triggers **`planned2`**.
3. **Vendor Rate Update** (`/vendor-rate-update` — `VendorUpdate.tsx` → `indent`)
   - **Queue:** `planned2` set & `actual2` empty.
   - Captures up to 3 vendor quotations, rates, payment terms, and optional comparison sheet.
   - Sets **`actual2`**, then triggers **`planned3`** (Three Party) or **`planned4`** (Regular).
4. **Department Approval (Technical)** (`/technical-approval` — `TechnicalApproval.tsx` → `indent`)
   - **Queue:** `planned3` set & `actual3` null, no vendor ranks yet.
   - Technical team ranks vendors (`L1`, `L2`, `L3`) based on specifications.
   - Sets **`actual3`** and triggers **`planned4`**.
5. **Management Approval (Rate)** (`/management-approval` — `RateApproval.tsx` → `indent`)
   - **Queue:** `planned4` set & `approved_vendor_name` null, vendor ranks present.
   - Selects final approved vendor, rate, and payment terms.
   - Sets **`actual4`** and triggers **`planned5`**.

### Phase 2 — Purchase Order & Lifting

6. **Pending PO to be Created** (`/pending-poss` — `PendingPo.tsx` → `indent` & `po_master`)
   - **Queue:** `po_requred === 'Yes'` and indent number not yet linked in `po_master`.
7. **Create PO** (`/create-po` — `CreatePO.tsx` → `po_master` & `indent`)
   - Generates formal Purchase Order with GST, discount, packaging/forwarding, terms & downloadable PDF (`POPdf.tsx`).
   - Inserts into `po_master` and updates `indent` with `po_number` and `po_qty`.
8. **PO History** (`/po-history` — `Order.tsx` → `po_master`)
   - Lists unique PO numbers, revision details, delivery status, and printable PDFs.
9. **Lifting** (`/get-lift` — `GetLift.tsx` → `store_in` & `indent`)
   - **Queue:** `planned5` set, `actual5` empty, pending lift quantity > 0.
   - Records vehicle, driver, bill number, bill status (`Bill Received` / `Not Received`), and freight details.
   - **Parallel triggers:** sets **`planned6`** (Store Check) and, if bill is missing, **`planned11`** (Bill Not Received). Also creates freight entries in `fullkitting` when transport is extra.

### Phase 3 — Store Check, HOD & Exception Handling

10. **Store Check** (`/store-in` — `StoreIn.tsx` → `store_in`)
    - **Queue:** `planned6` set & `actual6` empty (grouped by Vendor + Bill No).
    - Records physical receipt, received quantity, damage check, product & bill photos, and storage location.
    - Sets **`actual6`** and triggers **`plannedHod`**.
11. **HOD Check** (`/hod-store-check` — `HodStoreApproval.tsx` → `store_in`)
    - **Queue:** `plannedHod` set & `actualHod` empty.
    - Marks receipt as **`Approved`** (moves to payment) or **`Rejected`** (moves to Reject For GRN).
12. **Reject For GRN** (`/Quality-Check-In-Received-Item` — `QuantityCheckInReceiveItem.tsx` → `store_in`)
    - **Queue:** `planned7` set & `actual7` empty.
    - Processes rejected/damaged materials for return or debit note.
13. **Send Debit Note** (`/Send-Debit-Note` — `SendDebitNote.tsx` → `store_in`)
    - **Queue:** `planned9` set & `actual9` empty.
    - Issues formal debit note with copy attachment to the vendor.
14. **Bill Not Received** (`/Bill-Not-Received` — `BillNotReceived.tsx` → `store_in`)
    - **Queue:** `planned11` set & `actual11` empty (runs in parallel with Store Check).
    - Uploads missing vendor invoices once received.

### Phase 4 — Freight, Payments & 5-Stage Audit

15. **Freight Payment** (`/Full-Kiting` — `FullKiting.tsx` → `fullkitting`)
    - **Queue:** `planned` set & `actual` empty.
    - Manages transporter bilty number, route (`from` / `to`), rate type, amount, and bilty image.
16. **Process for Payment** (`/Payment-Status` — `PaymentStatus.tsx` → `po_master`, `payments`, `store_in`)
    - Groups bills by vendor, tracks outstanding balances, and schedules payments.
17. **Make Payment** (`/Make-Payment` — `MakePayment.tsx` → `payments` & `payment_history`)
    - **Queue:** `planned` set & `status !== 'Completed'`.
    - Records payment mode (`NEFT` / `RTGS` / etc.), amount, remark, and attachment, archiving completed entries into `payment_history`.
18. **Audit Data** (`/audit-data` — `AuditData.tsx` → `tally_entry` joined with `store_in`)
    - Five sequential sub-stages grouped by PO & stage:
      1. **Audit** (`planned1` → `actual1`)
      2. **Rectify Mistake** (`planned2` → `actual2`)
      3. **Reaudit** (`planned3` → `actual3`)
      4. **Tally Entry** (`planned4` → `actual4`)
      5. **Again Audit** (`planned5` → `actual5`)

### Reporting & Administration

- **DB For PC** (`/DBforPc` — `DBforPC.tsx`): Dynamically computed stage-wise pending/complete matrix across `PMPL`, `PURAB`, `PMMPL`, and `REFRASYNTH` with CSV/PDF export.
- **Administration** (`/administration` — `Administration.tsx`): Manage demo user accounts, firm mappings, and granular per-route permissions.
- **Additional Views in Codebase:** `POMaster.tsx`, `PendingIndents.tsx`, `ExchangeMaterials.tsx`, `ReturnMaterialToParty.tsx`, `RectifyTheMistake.tsx`, `ReauditData.tsx`, `TakeEntryByTally.tsx`, `AgainAuditing.tsx`, `StoreOutApproval.tsx`, `TatPage.tsx`.

---

## Database / Mock Tables Summary

| Sidebar Section | Primary Table | Visibility Trigger | Completion Field |
| :--- | :--- | :--- | :--- |
| **Create Indent** | `indent` | Form Submit | `planned1` |
| **Dept Indent Approval** | `indent` | `planned1` | `actual1` |
| **Vendor Rate Update** | `indent` | `planned2` | `actual2` |
| **Department Approval** | `indent` | `planned3` | `actual3` |
| **Management Approval** | `indent` | `planned4` | `approved_vendor_name` |
| **Pending PO** | `indent` + `po_master` | `po_requred = 'Yes'` | Linked PO |
| **Create PO** | `po_master` | `planned5` | `po_number` |
| **Lifting** | `store_in` | Pending PO Qty | `timestamp` |
| **Store Check** | `store_in` | `planned6` | `actual6` |
| **HOD Check** | `store_in` | `hod_planned` | `hod_actual` |
| **Bill Not Received** | `store_in` | `planned11` | `actual11` |
| **Reject For GRN** | `store_in` | `planned7` | `actual7` |
| **Send Debit Note** | `store_in` | `planned9` | `actual9` |
| **Freight Payment** | `fullkitting` | `planned` | `actual` |
| **Process for Payment** | `payments` | Outstanding > 0 | `planned` |
| **Make Payment** | `payments` / `payment_history` | `planned` | `status = 'Completed'` |
| **Audit Data** | `tally_entry` | `planned1`–`planned4` | `actual1`–`actual4` |

---

## Project Structure

```text
Store-Supabase-main/
├── docs/
│   ├── readme-banner.svg          # Animated hero banner
│   ├── github-badge.svg           # GitHub icon badge
│   └── workflow-animation.svg     # Animated end-to-end workflow diagram
├── public/
│   └── logo.png
├── src/
│   ├── components/
│   │   ├── element/               # Sidebar, DataTable, Heading, Logo, POPdf, AdminFileUpdater
│   │   ├── ui/                    # Radix + Tailwind UI primitives
│   │   └── views/                 # All procurement, store, payment, audit & admin views
│   ├── context/
│   │   ├── AuthContext.tsx        # Login-free Demo Admin context
│   │   └── SheetsContext.tsx      # Central state, refresh & PC report calculations
│   ├── lib/
│   │   ├── demoData.ts            # Seeded demo data for all tables
│   │   ├── mockSupabase.ts        # localStorage-backed mock Supabase client
│   │   ├── supabase.ts            # Demo client export (no .env required)
│   │   ├── pcReportUtils.ts       # Firm-wise stage counting & export helpers
│   │   └── fetchers.ts            # File upload helper (blob URLs in demo mode)
│   ├── services/                  # Table-level service wrappers
│   ├── types/                     # TypeScript interfaces & permission keys
│   ├── main.tsx                   # Routes, sidebar icons & badge counters
│   └── Workflow.md                # Legacy workflow notes
├── package.json
└── vite.config.ts
```

---

## Getting Started

```bash
# Install dependencies
npm install

# Run local development server (no .env needed!)
npm run dev

# Type-check and build for production
npm run build

# Preview production build
npm run preview
```

> **Note:** File uploads inside Demo Mode use temporary browser `blob:` URLs and do not persist across full page reloads. All table records persist in `localStorage` under key `store_app_demo_db_v1` and can be reset anytime via the **Reset Demo Data** button in the sidebar.
