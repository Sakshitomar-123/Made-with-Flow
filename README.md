# Workflow Builder — POC

A visual **workflow builder canvas** built with **Next.js 12.1.4 + React 17.0.2** and the
**React Flow** library (`reactflow@11`, React ≥17). It is a working proof-of-concept of a micro
automation tool (think n8n / Zapier style): you drag blocks onto an infinite canvas,
wire them together, give them colours, add conditions with multiple branches, and then
**simulate a run** to watch data travel through the graph.

**Stack:** `next@12.1.4` · `react@17.0.2` · `react-dom@17.0.2` · `reactflow@11` ·
`react-redux@^8.0.2` (+ `redux@4`, installed and peer-ready) · `zustand` (graph state) ·
`dagre` (auto-layout) · TypeScript 5.

Everything runs in the browser — no backend required. Workflows persist in
`localStorage` and can be exported / imported as JSON.

---

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
# or production
npm run build && npm start
```

Other scripts: `npm run typecheck` (strict TypeScript check).

> **Version notes**
> * `@types/react` is **pinned to `17.0.45`** on purpose — newer 17.x releases ship an
>   `exports` map that hides `./index.d.ts`, which makes Next 12.1.4's TypeScript setup
>   check fail with *"Please install @types/react"* even though it is installed.
> * `react-redux@^8` declares `redux` as a peer dependency, so `redux@^4.2.1` is
>   installed alongside it. React Flow v11 and zustand v4 both declare `react >= 17`,
>   so the whole stack runs on React 17.0.2.

---

## What it covers

| Area | Features |
| --- | --- |
| **Canvas** | Infinite React Flow canvas with a **clean white background** + light dot grid, zoom (0.25×–2×), pan, mini-map, fit-view, snap-to-grid, box-select (Shift + drag), multi-select (Ctrl + click) |
| **Blocks (nodes)** | `Trigger`, `Condition`, `Action`, `Delay`, `Transform`, `Notify`, `End` — each with its own icon, colour accent, summary line and config form |
| **Shapes (silhouette picker)** | Every block renders with a distinct **Miro-style silhouette** — no tilting, no rotated text. Pick any of the **11 shapes** in the inspector's *Shape* grid (Rounded, Rectangle, **Rhombus**, Triangle, Hexagon, Parallelogram, Chevron, Pill, Tag, Speech bubble, Circle) and it applies everywhere the node is drawn (canvas, minimap, palette previews). Defaults per kind: Trigger = tag, Condition = **rhombus**, Action = rectangle, Delay = pill, Transform = parallelogram, Notify = speech bubble, End = circle. Clip-path shapes (rhombus/triangle/hexagon/parallelogram/chevron) are painted through a background layer so text, handles and hover actions are never clipped, and **connection handles are pinned to the silhouette outline** — on a rhombus/triangle the edges leave straight from the shape itself instead of from a detached dot on the bounding box; old saves (`diamond`, `square`, `capsule`…) are normalised on load |
| **Template catalogue** | Click **Trigger / Action / Condition / Delay / Notify** in the palette (or *Browse templates* in the inspector) → searchable modal with ready-made presets: **Employee Joined, Employee Updated, Role Changed, Department Changed, Manager Changed, Promotion, Skill Updated, Assessment Completed, Course Completed**, 8 HR actions, 6 condition presets, notification & delay presets. Picking one creates a fully configured node — or re-configures the selected node (condition branch ids are remapped so existing edges keep working) |
| **Adding blocks** | Drag from the left palette (drag & drop with `dataTransfer`) **or** click a palette item — kinds with presets (Trigger, Action, Condition, Delay, Notify) open the **template catalogue**, the rest drop a default node in the centre of the viewport **or** the floating `+ node` button |
| **Connections** | Drag from a source handle to a target handle, duplicate/self connections rejected, condition nodes expose **one visible handle per branch** (a solid branch-coloured dot, dynamically positioned on the node's silhouette so each of the 4–5 branches can be grabbed and connected individually), coloured smooth-step edges with arrow markers and editable labels |
| **Condition logic** | Field (dot path), operator (`== != > < >= <= contains exists isTrue`), value, **dynamic branch list** (add / rename / recolour / remove branches — min 2). **Multiple clauses per node**: add `+ Add condition` for 3–4+ rules on one node, combine them with **ALL (AND)** or **ANY (OR)**, and pick fields from a dropdown of **every dot-path in the trigger payload & test data** (`department`, `designation`, `employee.name`, `order.total`…) |
| **Multi-way switch** | Give **any branch its own rule** (per-branch clauses with AND/OR) and the node becomes a switch: rules are checked **top-to-bottom against the test data, first match wins**, a branch without a rule is the **else** path — e.g. `< 100` · `<= 500` · else. The node card shows the rule summary on each branch pill, the run console logs every route's evaluation, and the validator warns when no else branch exists. With no branch rules the legacy true/false behaviour applies |
| **Colour** | Per-node colour picker (10-colour palette) on the node itself **and** in the inspector. The colour flows to every outgoing edge + arrow marker; branch colours are editable too |
| **Duplicate** | Hover toolbar button on any node, inspector **Duplicate** button, `⧉ dup` toolbar button and `Ctrl+D` — duplicates the whole selection **including the internal connections** |
| **Editing** | Inline rename, description, per-type config forms, edge label / colour / animation, workflow name, description and **test-data JSON** (used by conditions) |
| **History** | Undo / redo with coalesced history for typing (`Ctrl+Z`, `Ctrl+Y`, `Ctrl+Shift+Z`), 60 snapshots |
| **Clipboard** | Copy / paste / delete selection (`Ctrl+C`, `Ctrl+V`, `Del`) |
| **Layout** | One-click automatic left-to-right layout with `dagre` |
| **Validation** | Live checks: missing/duplicate trigger, orphan nodes, unreachable nodes, unconnected branches, condition without a field, switch rules without a field, switch without an else branch, actions without a URL, missing end node. Click an issue to fly to the node |
| **Run simulation** | Walks the graph from the trigger, evaluates conditions against the test data, animates node statuses (`queued → running → done / skipped`), animates travelled edges, and streams a timestamped **run console** (branch decisions, skipped branches, API calls, delays, notifications). Supports **Stop** and **Reset** |
| **Persistence** | Save / load in `localStorage` (dashboard lists all workflows), `Ctrl+S`, unsaved-changes indicator, browser unload warning, JSON **export** (download) and **import** |
| **Dashboard** | Home page listing saved workflows with create (demo template / blank), open and delete |

---

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Ctrl+Z` / `Ctrl+Y` (`Ctrl+Shift+Z`) | Undo / redo |
| `Ctrl+C` / `Ctrl+V` | Copy / paste selection |
| `Ctrl+D` | Duplicate selection |
| `Delete` / `Backspace` | Delete selection |
| `Ctrl+S` | Save workflow |
| `Ctrl+Enter` | Run the simulation |
| `Escape` | Deselect |
| `Shift + drag` | Rubber-band selection |
| `Ctrl + click` | Add to selection |

---

## Project structure

```
WorkFlow/
├─ pages/
│  ├─ _app.tsx               # imports reactflow style + global css
│  ├─ index.tsx              # dashboard (list / create / delete workflows)
│  └─ builder/[id].tsx       # client-only builder (next/dynamic ssr:false)
├─ components/
│  ├─ Builder.tsx            # shell: keyboard shortcuts, hydration, validation loop
│  ├─ Canvas.tsx             # <ReactFlow> wrapper, drag&drop, arrow <defs>, mini-map
│  ├─ NodeCard.tsx           # custom node renderer (all 7 kinds) + on-node toolbar
│  ├─ CatalogPicker.tsx      # searchable template modal (triggers, actions, …)
│  ├─ ColoredEdge.tsx        # custom edge (colour, label pill, delete button)
│  ├─ NodePalette.tsx        # left rail (draggable blocks + legend)
│  ├─ Inspector.tsx          # right rail (node / edge / workflow settings)
│  ├─ Toolbar.tsx            # run, history, layout, save, export, import…
│  ├─ RunConsole.tsx         # simulation log overlay
│  └─ IssuesPanel.tsx        # validation overlay
├─ lib/
│  ├─ store.ts               # zustand store: graph, history, clipboard, run, persistence
│  ├─ catalog.ts             # ready-made templates per block kind (HR demo catalogue)
│  ├─ executor.ts            # the run engine (walks the graph, evaluates conditions)
│  ├─ validation.ts          # static workflow checks
│  ├─ layout.ts              # dagre auto-layout
│  ├─ templates.ts           # node factory, kind metadata, dummy workflow
│  ├─ storage.ts             # localStorage index + body read/write
│  ├─ colors.ts              # colour palette, marker ids, rgba helper
│  ├─ rf.ts                  # React Flow instance registry (fit/center/screenToFlow)
│  ├─ id.ts                  # tiny id generator
│  └─ types.ts               # shared TypeScript model
├─ styles/globals.css        # dark theme for the whole app
├─ docs/DEMO_GUIDE.md        # step-by-step demo script + architecture explanation
└─ next.config.js / tsconfig.json
```

---

## How it works (short version)

1. **State** — a single zustand store (`lib/store.ts`) owns `nodes`, `edges`, meta,
   selection, history (`past`/`future`), clipboard and the run state. React Flow is
   controlled: `onNodesChange` / `onEdgesChange` are forwarded straight into the store
   (`applyNodeChanges` / `applyEdgeChanges`), so React Flow never keeps its own copy.
2. **Mutations** — every structural change goes through `mutate()`, which snapshots the
   previous state into the undo stack first (text typing is *coalesced* inside a 700 ms
   window so one undo removes the whole word, not one letter).
3. **Rendering** — `nodeTypes`/`edgeTypes` are registered once at module scope
   (`trigger`, `condition`, … → `NodeCard`, `colored` → `ColoredEdge`). Node colour is
   passed as a CSS custom property `--c`, which drives the accent bar, icon, handles,
   border glow and status ring.
4. **Run engine** — `executor.ts` receives a small `RunApi` (read graph, set status,
   animate edge, log, `shouldStop`) from the store, so it can stay a pure, testable
   function. It walks the graph with a queue, evaluates conditions against
   `sampleData` (dot-path lookup + operator). If any branch carries a **rule** the node
   runs in **switch mode** (`routeBranches`): rules top-to-bottom, first match wins,
   rule-less branch = else; otherwise the legacy true/false branch pick applies. Untaken
   branches' nodes are marked *skipped*, and it sleeps ~420 ms per step (1.2 s for delays)
   so the demo is watchable.
5. **Validation** runs on every `nodes`/`edges` change and stores `issues`; clicking an
   issue calls `focusNode()` → `ReactFlowInstance.setCenter()`.
6. **Layout** runs dagre (`LR`, ranksep 140) and writes the positions back into the
   store, then `fitView()`.

---

## Dummy workflow shipped with the demo

```
New Order Received ─▸ Enrich Customer ─▸ High-value order? (3-way switch)
                                        ├─ Small (order.total < 100)  ▸ Create CRM Deal ▸ Wait for Review ┐
                                        ├─ Mid   (order.total <= 500) ▸ Apply Standard Pricing ──────────┤
                                        └─ Large (else)               · unconnected → issues warning    │
                                                                                                         ▼
                                                                                 Send Receipt Email ▸ Order Processed
```

Test data used by the switch: `order.total = 250` → route 1 `Small` fails, route 2 `Mid`
passes → the **Mid** branch executes, `Small` is reported as *skipped* in the run console,
and the `else` route is logged as the fallback. Select the condition node and change its
shape (e.g. Triangle) in the inspector to see the silhouette change everywhere.

---

## Out of scope for the POC / next steps

* Real HTTP execution, webhooks, auth and secrets
* Backend persistence (DB + accounts) and real-time collaboration
* Nested sub-workflows, loops, wait-for-event / human-in-the-step nodes
* Versioning, scheduling (cron) and execution history
* Undo of viewport changes; grouped node frames (subflows)

See `docs/DEMO_GUIDE.md` for the guided demo script.
