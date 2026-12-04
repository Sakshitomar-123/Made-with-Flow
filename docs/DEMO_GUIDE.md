# Workflow Builder POC — Demo & Explanation Guide

> Use this document to **run a live demo** and to **explain** what the POC covers,
> how it is built, and how each feature works.
> Estimated demo time: **8–10 minutes**.

---

## 0. Before you start

```bash
npm install
npm run dev          # → http://localhost:3000
```

* The app is 100 % client-side. Nothing leaves the browser.
* First visit seeds the dashboard with the **"Order Processing (demo)"** workflow
  (8 nodes / 8 connections), so there is always something to show.

---

## 1. The 30-second pitch

"This is a visual workflow builder — the same interaction model as n8n, Zapier or
Airflow's canvas. You drag **blocks** onto an infinite React Flow canvas, wire them
together, colour-code them, add **condition branches**, duplicate steps in one click,
validate the graph, and press **Run** to watch a simulation execute the flow and log
every decision. It is built on **Next.js 12** with the **React Flow** library and
stores everything locally, so it runs anywhere with no backend."

---

## 2. Guided demo script

### 2.1 Open a workflow (30 s)

1. Dashboard → shows the saved workflow cards (name, node count, last updated).
2. Click **`+ New from demo template`** (8-node sample) or **`+ Blank workflow`**.
3. Click **Open ▸** on the demo card.

> **Explain:** two routes, `pages/index.tsx` (dashboard) and `pages/builder/[id].tsx`.
> The builder is loaded with `next/dynamic` + `ssr: false` because React Flow needs
> `window`; that keeps Next.js 12's static generation intact.

### 2.2 The anatomy of the screen (1 min)

| Region | What to say |
| --- | --- |
| **Top toolbar** | workflow name + unsaved dot, undo/redo, duplicate/delete selection, auto-layout, fit view, issues, logs, Run/Stop/reset, save/export/import |
| **Left palette** | the 7 block types — draggable (drop on canvas) or clickable (adds in the centre) |
| **Centre canvas** | infinite React Flow canvas, dot grid, mini-map, zoom controls, node counter chip, keyboard-shortcut hint bar |
| **Right inspector** | context sensitive: **node** settings → **edge** settings → **workflow** settings when nothing is selected |
| **Bottom overlay** | run console (simulation logs) |

### 2.3 Pick a block from the template catalogue (1.5 min) ⭐ new

1. In the left palette click **Trigger** — instead of dropping a generic node, a
   **searchable catalogue** opens (exactly like the HR trigger list):
   *Employee Joined, Employee Updated, Role Changed, Department Changed,
   Manager Changed, Promotion, Skill Updated, Assessment Completed, Course Completed.*
2. Type "course" (or just "empl") to filter, then click **Course Completed**.
   A fully configured node lands in the centre of the canvas: correct name,
   description, icon, colour and webhook payload.
3. Do the same for **Action** (Create Employee Record, Assign Onboarding Tasks,
   Generate Performance Report, Archive Employee, Call HRIS Webhook…),
   **Condition** (Department is Engineering? / Tenure over 2 years? / Skill rating ≥ 4? …),
   **Delay** and **Notify**.
4. Select an existing node of that kind and click
   **“Browse templates — replace this step”** in the inspector: the catalogue
   *re-configures the selected node* instead of adding a new one. For conditions the
   branch ids are remapped, so the edges you already drew stay connected.

> **Explain:** templates live in `lib/catalog.ts` (`CatalogItem = name + description +
> icon + colour + config + branches`). `applyCatalogItem()` in the store either updates
> the selected node of the same kind or creates a new node in the canvas centre;
> `components/CatalogPicker.tsx` is a generic modal (search, Enter = first hit,
> Esc = close). Adding a new block type's presets = adding one array to `CATALOG`.

### 2.4 Build a step live (2 min)

1. **Drag** the `Delay` block onto the canvas (or click it).
   > *Explain:* `onDrop` reads `dataTransfer.getData('application/reactflow-kind')`,
   > converts screen → flow coordinates with `screenToFlowPosition()`, and the store
   > creates a node with a default config for its kind.
2. **Connect** it: drag from a node's right handle to the new node's left handle.
   > *Explain:* `onConnect` rejects self-loops and duplicates, and picks the edge colour
   > from the source node (or the branch colour for conditions).
3. **Select the new node** → the inspector shows its form. Change the name and the
   **duration** (5 → 1 minutes).
   > *Explain:* text inputs write into the store with *coalesced* history, so one undo
   > step reverts the whole edit, not one keystroke.
4. **Colour it:** hover the node → the mini toolbar appears (`⧉ duplicate`,
   `● colour`, `✕ delete`). Pick **Rose**.
   > *Explain:* colour is stored in `data.color`, rendered as the CSS variable `--c`,
   > and **flows to every outgoing edge** including its arrow marker — the whole branch
   > re-tints instantly.
5. **Duplicate:** hover `⧉` (or select + `Ctrl+D`, or the toolbar `⧉ dup`).
   > *Explain:* duplicating a **selection** also copies the connections *between* the
   > selected nodes, with fresh ids — that's how you clone a whole sub-flow.
6. **Undo / redo** it (`Ctrl+Z`, `Ctrl+Y`).

### 2.5 Condition logic (2 min)

1. Select **"High-value order?"**.
2. Show the inspector: field `order.total`, operator `>=`, value `100`.
3. **Multiple rules on one node** — click **`+ Add condition`** twice more: add
   `order.total <= 1000` and `customer.tier == gold`, then switch **Match** to
   *ALL (AND)* or *ANY (OR)*. Each rule is its own card (`#1`, `#2`, `#3`) with its
   own field/operator/value and a ✕ to remove it.
   > *Explain:* click any field box → the dropdown lists **every dot-path from the
   > trigger payload and the test data** (`department`, `designation`,
   > `employee.name`, `order.total`…), so after dropping an *Employee Joined*
   > trigger you immediately get `department` / `employee.designation` to pick.
   > `lib/conditions.ts` evaluates all clauses (`evaluateCondition`) and the node
   > card + run console show the full expression, e.g.
   > `2 conditions · order.total >= 100 AND customer.tier == gold`.
4. **Shape picker** — scroll to the **Shape** grid (right under *Colour*): 11 swatches
   (Rounded, Rectangle, Rhombus, Triangle, Hexagon, Parallelogram, Chevron, Pill, Tag,
   Speech bubble, Circle). Click **Triangle** → the condition node instantly re-draws as
   a triangle on the canvas (and in the minimap).
   > *Explain:* `data.shape` drives a `wf-shape--*` class on `NodeCard`. Border-radius
   > shapes (rounded/rect/pill/tag/bubble/circle) style the card directly; clip-path
   > shapes (rhombus/triangle/hexagon/parallelogram/chevron) paint their silhouette
   > through a background layer — **no tilting**, and text/handles/hover-actions are
   > never clipped. Handles are re-anchored onto the outline too (`silhouetteInset()`
   > in `NodeCard`), so on a rhombus/triangle the edges **leave the shape itself** —
   > no detached dot floating beside the node. Defaults come from `KIND_META`
   > (condition = rhombus, trigger = tag,
   > delay = pill…); old saves with legacy shape ids are normalised on load.
5. Show the **Branches** editor: rename `True` → `Yes`, click `+ Add` to create a third
   branch, recolour it by clicking its colour dot.
   > *Explain:* each branch is its own **source handle** on the node, positioned
   > dynamically (`top: (i+1)/(n+1) × 100 %` and inset onto the silhouette), so the
   > node visually grows with its branches. Every branch handle is a solid
   > branch-coloured dot with a dark ring — clearly visible on the white canvas —
   > so all 4–5 branches can be grabbed and connected individually. Edges created
   > from a branch inherit the branch label + colour.
6. **Multi-way switch** — under each branch click **`➕ Make this a rule branch`** and
   give it clauses, e.g. branch *Small*: `order.total < 100`, branch *Mid*:
   `order.total <= 500` (each clause row = field / operator / value, `+ Add condition`
   for several per branch, match ALL/ANY). Leave the third branch rule-less.
   > *Explain:* as soon as one branch has a rule the node switches from true/false to
   > **switch mode** (`routeBranches`): rules are checked **top-to-bottom against the
   > test data, first match wins**, and the rule-less branch is the **else** fallback —
   > exactly how you'd express `< 20` · `>= 20 AND <= 40` · `> 40 AND <= 70` · else.
   > The node card shows `N-way switch · first match wins` and prints each rule on its
   > branch pill; the validator warns if no else branch exists.
7. Click the **connection** (edge) coming out of the condition → the inspector switches
   to **Connection** settings: label, colour, "always animated", and a delete button.
   > *Explain:* the custom `ColoredEdge` draws a coloured smooth-step path, a label pill
   > and an inline delete control.

### 2.6 Validation (1 min)

1. Click `⚑ issues` in the toolbar.
2. Show the panel: `0 errors` on the demo (the unconnected *Large (else)* branch shows
   as a warning — click it to fly to the condition node).
3. Delete a node with **no** outgoing connection (or disconnect one) → warnings appear
   instantly ("has no outgoing connection", "orphan", "unreachable…").
4. Click an issue → the canvas **flies to the offending node**.

> *Explain:* `lib/validation.ts` runs after every graph change: trigger presence and
> count, orphan nodes, reachability from the trigger (BFS), branch connectivity,
> required config, and the presence of an End node.

### 2.7 Run the simulation (2 min) ⭐ the wow moment

1. Press **`▶ Run`** (or `Ctrl+Enter`).
2. Watch: nodes go `queued → running → done` with a glow, travelled edges animate,
   the console streams the execution.
3. Point out the **branch decision** (legacy true/false mode):

   ```
   ⑂ order.total (250) >= 100 → TRUE → took branch "True"
   ↷ branch "False" skipped "Apply Standard Pricing"
   ```

   or, once any branch carries a rule (**switch mode**):

   ```
   ⑂ [switch · 3 routes] 1) "Small": order.total < 100 → 250 = FALSE
                        · 2) "Mid": order.total <= 500 → 250 = TRUE
                        · 3) else "Large" (fallback)  ⇒  took "Mid"
   ↷ branch "Small" skipped "Create CRM Deal"
   ```

4. Show the **skipped branch** greys out while the taken branch runs to the End node.
5. Press **Stop** mid-run (nodes freeze) and **⟲ reset** to clear statuses + logs.
6. Edit the **test data** in the inspector (nothing selected) → change
   `order.total` to `25` → Apply → Run again → now the *Small* branch (`< 100`)
   executes and the *Mid* branch is skipped.

> *Explain:* `lib/executor.ts` is a pure async function. The store hands it a tiny
> `RunApi` (`getNodes`, `setStatus`, `setEdgeRunning`, `log`, `shouldStop`), it walks
> the graph with a queue, resolves dot-paths in `sampleData` and applies the operator.
> With per-branch rules it calls `routeBranches` (first matching rule wins, rule-less
> branch = else); in legacy mode it picks branch #1 for true / #2 for false
> (label-matched: `Yes/No`, `True/False`), marks everything else *skipped*, and sleeps
> ~420 ms per step (1.2 s for delays) so the demo is watchable. Because it only talks
> through `RunApi`, the engine can be unit-tested or swapped for a real API runner later.

### 2.8 Tidy up, save, export (1 min)

1. **⬈ layout** — one click re-arranges the whole graph left→right (dagre, LR,
   ranksep 140), then fits the view.
2. **⊡ fit** — fit the graph back into the viewport.
3. **💾 save** (`Ctrl+S`) — writes to `localStorage`; the orange "unsaved changes"
   dot disappears.
4. **⇩ export** — downloads `order-processing-demo.json`.
5. Go back to the dashboard → **`+ Blank workflow`** → **⇧ import** the JSON.
   > *Explain:* the file format is the same shape as the store
   > (`{ version, name, description, nodes, edges, sampleData }`), so export → import is
   > lossless. Refreshing the browser keeps your edits (per-workflow key
   > `wfb:flow:<id>` + an index `wfb:index:v1`).

---

## 3. Feature checklist (what the POC covers)

- [x] React Flow canvas: zoom, pan, grid, mini-map, controls, fit view, snap
- [x] 7 block types: trigger, condition, action, delay, transform, notify, end
- [x] **Template catalogue**: searchable presets per block kind (9 HR triggers,
      8 actions, 6 condition presets, notification/delay presets) — create *or* replace
- [x] Drag & drop **and** click-to-add from the palette
- [x] Connect handles, branch-specific handles, connection validation
- [x] Condition logic with configurable field/operator/value + **dynamic branches**
- [x] **Multi-clause conditions**: 3–4+ rules per node, ALL/ANY combiner, per-clause
- [x] **Multi-way switch**: per-branch rules, first match wins, rule-less branch = else,
      rule summaries on branch pills + in the run console
- [x] **Shape picker**: 11 Miro-style silhouettes per node (rhombus, triangle, hexagon,
      parallelogram, chevron via un-tilted clip-path layers; pill/tag/bubble/circle/… via
      border-radius), applied everywhere the node renders
      remove, field suggestions from trigger payload + test data, full expression on
      the node card and in the run log
- [x] **Per-kind silhouette** decided at creation time (tag / diamond / square /
      capsule / wave / bubble / stop)
- [x] Per-node **colour** picker (node + edge + arrow marker inherit it)
- [x] **Duplicate** single node, selection, and internal sub-graph connections
- [x] Copy / paste / delete selection, undo / redo history
- [x] Context inspector for node / edge / workflow + test-data JSON editor
- [x] Auto-layout (dagre), fit view, focus-on-issue
- [x] Live **validation** with clickable issues
- [x] **Run simulation** with statuses, animated edges, branch skipping, console,
      stop/reset
- [x] Save / load / export / import / dashboard, unsaved-changes guard
- [x] Keyboard shortcuts, responsive layout, dark theme

---

## 4. Architecture explanation (for the technical audience)

```
┌──────────────┐   onNodesChange / onEdgesChange / onConnect
│  React Flow  │ ───────────────────────────────────────────┐
│  <Canvas/>   │                                            ▼
└──────────────┘                                  ┌──────────────────┐
                                                  │  zustand store   │
┌──────────────┐   actions (add/dup/color/…)      │  lib/store.ts    │
│  Inspector/  │ ───────────────────────────────► │  nodes, edges,   │
│  Toolbar     │                                  │  history, run,   │
└──────────────┘                                  │  clipboard       │
                                                  └───────┬──────────┘
             ┌───────────────┬──────────────┬─────────────┼──────────────┐
             ▼               ▼              ▼             ▼              ▼
      lib/validation   lib/executor    lib/layout    lib/storage    lib/templates
      (issues)         (simulated run) (dagre)       (localStorage) (node factory)
```

**Key design decisions**

1. **Controlled React Flow** — nodes/edges live only in the store; React Flow emits
   *changes*, the store applies them. This makes undo, duplication, import/export and
   the run simulation all operate on one single source of truth.
2. **`mutate()` with history** — every mutation snapshots first; typing is coalesced
   (700 ms window) so undo stays intuitive.
3. **Run engine decoupled via `RunApi`** — the executor never imports React; it only
   reads/writes through the injected API. Replacing the simulation with real HTTP calls
   means changing one file (`lib/executor.ts`).
4. **Node kind = node `type`** — React Flow maps `type` → component. All 7 kinds share
   `NodeCard`, which branches its header, summary line and handles on `data.kind`.
   Handles for conditions are generated from `data.branches`, so adding a branch in the
   inspector adds a real connection point.
5. **Colour as a design token** — one hex in `data.color` drives the card accent, icon
   tint, handles, edge stroke, arrow marker (`colors.ts` maps hex → marker id) and the
   mini-map. Recolouring a node automatically recolours its edges.
6. **SSR-safe** — the builder is dynamically imported with `ssr: false`, which is the
   supported way to use `window`-dependent libraries in Next.js 12's pages router.

---

## 5. Talking points / likely questions

| Question | Answer |
| --- | --- |
| *Why Next.js 12?* | Pages router + `next/dynamic({ ssr:false })` keeps React Flow (DOM-only) out of SSR while still shipping static pages. |
| *Is it really running anything?* | The run is a **simulation**: it executes the same graph traversal logic and condition evaluation a real runner would, but replaces the HTTP/notification side effects with timed log entries. `lib/executor.ts` is the seam where a real runner plugs in. |
| *How are conditions evaluated?* | Dot-path lookup into `sampleData` (`order.total`) + an operator (`== != > < >= <= contains exists isTrue`). Several clauses per node combine with ALL/ANY. Routing is either legacy (**true → first branch, false → second**, label-matched `Yes/No`, `True/False`) or — as soon as any branch has its own rule — **switch mode**: rules top-to-bottom, first match wins, rule-less branch = else. |
| *Where is data stored?* | `localStorage` only: `wfb:index:v1` (list) and `wfb:flow:<id>` (body). Export/import gives you portability. |
| *Can I add my own block?* | Yes: add a kind to `NodeKind` + `KIND_META` + `defaultConfig()` in `lib/templates.ts`, add an icon entry to the palette (`PALETTE_ORDER`), and add an inspector section in `components/Inspector.tsx`. Everything else (status, colours, layout, run) picks it up automatically. |
| *Can I change a node's shape?* | Yes — select any node and pick one of the **11 shapes** in the inspector's *Shape* grid (Rounded, Rectangle, Rhombus, Triangle, Hexagon, Parallelogram, Chevron, Pill, Tag, Speech bubble, Circle). The silhouette applies everywhere the node is drawn and is stored in `data.shape`; each kind ships with a sensible default (Condition = rhombus). |
| *Why do the lines start on the shape instead of a floating dot?* | React Flow anchors every edge to a **handle**, so for clip-path shapes (rhombus/triangle/…) the handles are computed onto the outline (`silhouetteInset()` — e.g. a rhombus handle sits at `\|50 − t\| %` from the right edge at height `t`). Each branch is a solid branch-coloured handle dot you can grab individually — drag one to any node's left handle and a labelled edge appears. The canvas itself is plain white with a light dot grid so the coloured flows read clearly. |
| *Can I add my own trigger/action template?* | Even easier: push a `CatalogItem` (`name`, `description`, `icon`, `colour`, `config`, optional `branches`) into the right array in `lib/catalog.ts` — it shows up in the picker, the node card and the run engine with no other changes. |
| *What about multi-select duplication of a whole branch?* | Shift+drag a box around it → `⧉ dup` / `Ctrl+D`; internal edges are cloned too. |
| *Performance?* | Fine for POC-sized graphs (dozens–hundreds of nodes). For thousands you'd virtualise and move history to structural sharing (immer). |

---

## 6. Suggested demo closing line

"So in ten minutes we went from a blank canvas to a colour-coded, validated,
duplicated, branch-aware workflow with a full simulated execution log — all on top of
React Flow and a single store. The next step is swapping `lib/executor.ts` for real
connectors and putting `lib/storage.ts` behind an API."
