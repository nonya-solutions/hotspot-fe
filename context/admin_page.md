# Admin CRUD Page Blueprint

A guide for creating new admin management pages (e.g. Packages, Routers) that follow this codebase's established pattern. Read this fully before writing a new page — it documents the shared components, conventions, and the exact structure every page follows so new pages are consistent and reuse existing infrastructure instead of reinventing it.

## When to use this blueprint

Any admin page that manages a list of entities: create, edit, delete, search, bulk-select-delete, with summary stats and charts on top. Examples already built: `Packages` (`pages/admin/packages.tsx`), `Routers` (`pages/admin/routers.tsx`).

## Shared components (do not reimplement)

| Component        | Path                                | Purpose                                                                                                                       |
| ---------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `Table`          | `components/Table.tsx`              | Generic data table with built-in row selection, checkboxes, column generation from object keys                                |
| `RowActionsMenu` | exported from`components/Table.tsx` | Per-row "..." menu with Edit/Delete                                                                                           |
| `Modal`          | `components/Modal.tsx`              | Slide-over (`position="right"`) or centered (`position="center"`) modal shell with header/scrollable-content/footer layout    |
| `Switch`         | `components/Switch.tsx`             | Toggle switch, used for active/inactive booleans                                                                              |
| `Checkbox`       | `components/Checkbox.tsx`           | Used internally by`Table` for row selection, and standalone (e.g. "Unlimited" checkbox in a form)                             |
| `StatCard`       | `components/StatCard.tsx`           | Small metric card: icon, label, big number, caption                                                                           |
| `Base`           | `components/core.ts`                | Base interface every entity extends — provides`ID` (and likely `CreatedAt`/`UpdatedAt`/`DeletedAt`, which `Table` auto-hides) |

**Never build a new table, modal, or toggle from scratch.** If an existing component is missing a capability you need (e.g. a new column-render type), extend that shared component — don't fork it.

## File structure for a new entity "Widget"

Two files, following the `Packages`/`PackageFormModal` split:

1. **`forms/widget.tsx`** — the create/edit modal (`WidgetFormModal`)
2. **`pages/admin/widgets.tsx`** — the page itself (`Widgets`), which owns the entity's `interface Widget extends Base` and all state

---

## Part 1 — The form modal (`forms/widget.tsx`)

### Required exports

```typescriptreact
export interface WidgetFormValues { /* every editable field, all as their edit-friendly primitive shape */ }
export interface WidgetFormModalProps {
    open: boolean
    onClose: () => void
    onSubmit: (values: WidgetFormValues) => void
    initialValue?: Widget | null   // null/undefined = create mode, present = edit mode
}
```

`WidgetFormValues` is usually NOT identical to the `Widget` entity type — it excludes server-managed fields (`ID`, computed status, etc.) and may encode compound values as a single string (see "Field components" below) that the page's `handleSubmit` decodes back out.

### Shared style constants (copy these verbatim into every form file)

```typescriptreact
const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-pale rounded h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const bareInputClass = "bg-transparent outline-none w-full h-full px-4"
```

### Field components — one per data type, not one generic input

Build a small, purpose-specific component for each kind of field instead of a single generic text input for everything. Established patterns to reuse or copy:

- **`TextField`** — plain free-text (name, model, username)
- **`CurrencyField`** — numeric input with a fixed currency prefix (e.g. `UGX`)
- **`NumberField`** — comma-formatted numeric input, `type="text"` (never `type="number"`, to avoid native spinner arrows), strips non-digits on change
- **Compound value fields** (e.g. `DurationField`, `DataLimitField`, `SpeedLimitField`) — parse a single string value (`"8 HRS"`, `"500 GB"`, `"10mbps"`) into amount + unit via regex, render a `NumberField` + a custom `Dropdown`, and reassemble into the single string on any change. This keeps the parent's stored shape a plain string while the UI presents it as structured fields.
- **`Dropdown<T extends string>`** — a generic custom dropdown (button + popover list), used in place of every native `<select>`. Closes on outside click via a `ref` + `mousedown` listener. Reuse this generic one for every enum-like field rather than writing a new dropdown per field.
- **`PasswordField`** — masked input with a Show/Hide toggle button
- **`ToggleField`** — wraps `Switch` with a label + optional description, for boolean fields (e.g. "Active")

Each field component takes a minimal, consistent prop shape:

```typescriptreact
interface FieldProps {
    label: string
    value: string
    onChange: (value: string) => void
    placeholder?: string
}
```

### Create vs edit — the `MODE_COPY` pattern

Never scatter `isEdit ? x : y` ternaries through the JSX. Centralize the diff:

```typescriptreact
interface ModeCopy {
    heading: string
    description: string
    submitLabel: string
    // add more fields here if edit/create need to differ elsewhere (e.g. password placeholder)
}

const MODE_COPY: Record<"create" | "edit", ModeCopy> = {
    create: { heading: "Add widget", description: "...", submitLabel: "Add widget" },
    edit:   { heading: "Edit widget", description: "...", submitLabel: "Save changes" },
}
```

Inside the component:

```typescriptreact
const mode: "create" | "edit" = initialValue ? "edit" : "create"
const copy = MODE_COPY[mode]
```

Then reference `copy.heading`, `copy.description`, `copy.submitLabel` wherever the JSX used to branch. If a future requirement needs edit-only fields or different validation, that diff goes in `ModeCopy` too — one object to read, not JSX archaeology.

### Populating the form on open

```typescriptreact
const [form, setForm] = useState<WidgetFormValues>(emptyForm)

useEffect(() => {
    if (open) {
        setForm(initialValue ? { /* map initialValue fields to WidgetFormValues shape */ } : emptyForm)
    }
}, [open, initialValue])
```

### Modal wiring

```typescriptreact
<Modal
    open={open}
    onClose={onClose}
    position="right"
    actions={
        <div className="flex gap-3 justify-end w-full">
            <button type="button" onClick={onClose} className="h-11 px-5 rounded border border-text/10 text-text/70">
                Cancel
            </button>
            <button type="button" onClick={() => onSubmit(form)} className="h-11 px-5 rounded bg-primary text-paper">
                {copy.submitLabel}
            </button>
        </div>
    }
>
    <div className="flex flex-col gap-4 p-1">
        {/* heading + description, then fields */}
    </div>
</Modal>
```

**Never use `text-white` or `bg-white`.** Use `text-paper` for text on a filled/primary background, and `bg-paper` for any popover/dropdown surface (matches the app's dark theme token, unlike a hardcoded white which breaks dark mode). Every custom `Dropdown` popover uses `bg-paper`, not `bg-white`.

---

## Part 2 — The page (`pages/admin/widgets.tsx`)

### Entity type

```typescriptreact
export interface Widget extends Base {
    // all persisted fields
}
```

### Imports (standard set)

```typescriptreact
import { PlusIcon, TrashIcon, /* stat icons */ } from "@phosphor-icons/react"
import { useMemo, useState } from "react"
import Table, { ColumnOverride, RowActionsMenu } from "../../components/Table"
import WidgetFormModal, { WidgetFormValues } from "../../forms/widget"
import { Base } from "../../components/core"
import StatCard from "../../components/StatCard"
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
    PieChart, Pie, Cell,
} from "recharts"
import type { ValueType } from "recharts/types/component/DefaultTooltipContent"
```

Note: **no `CartesianGrid`** — charts in this app have no grid strokes (see Charts section).

### State

```typescriptreact
const [widgets, setWidgets] = useState<Widget[]>([ /* mock/initial data */ ])
const [search, setSearch] = useState("")
const [modalOpen, setModalOpen] = useState(false)
const [editingWidget, setEditingWidget] = useState<Widget | null>(null)
const [selectedWidgets, setSelectedWidgets] = useState<Widget[]>([])

const filteredWidgets = widgets.filter(w => w.name.toLowerCase().includes(search.toLowerCase()))
```

### CRUD handlers

```typescriptreact
const handleSubmit = (values: WidgetFormValues) => {
    if (editingWidget) {
        setWidgets(prev => prev.map(w => (w.ID === editingWidget.ID ? { ...w, ...values } : w)))
    } else {
        setWidgets(prev => [...prev, { ID: nextId++, ...values }])
    }
    setModalOpen(false)
}

const deleteSelected = () => {
    const idsToDelete = new Set(selectedWidgets.map(w => w.ID))
    setWidgets(prev => prev.filter(w => !idsToDelete.has(w.ID)))
    setSelectedWidgets([])
}
```

`let nextId = <n>` is declared at module scope (outside the component), seeded above the initial mock array's highest ID.

### Column overrides — friendly labels, hidden internals, custom renders

```typescriptreact
const overrides: Partial<Record<keyof Widget, ColumnOverride<Widget>>> = {
    someInternalField: { hidden: true },
    rawFieldName: { label: "Human-friendly label" },
    booleanField: {
        label: "Status",
        render: (_v, row) => <Switch checked={row.booleanField} onChange={checked => toggleField(row, checked)} />,
    },
    enumField: {
        label: "Status",
        render: (_v, row) => <StatusPill status={row.enumField} />,
    },
}
```

Rules:

- Every raw camelCase field the table would otherwise auto-label gets a human-friendly `label` unless it's `hidden`.
- Fields not meant for the table (credentials, internal flags, IDs beyond `Base`'s auto-hidden ones) get `hidden: true`.
- Status-like fields get a small pill component (see `StatusPill` pattern in `routers.tsx`) — colors for status pills (online/offline, active/inactive) are semantic and MAY use color (e.g. green/gray), unlike charts which must stay neutral (see below).

### StatCards

3–4 `StatCard`s derived via `useMemo`, summarizing the current `widgets` state (counts, averages, etc.):

```typescriptreact
const stats = useMemo(() => {
    const total = widgets.length
    // ...derive whatever is meaningful for this entity
    return { total, /* ... */ }
}, [widgets])
```

```typescriptreact
<div className="flex flex-wrap gap-3">
    <StatCard icon={<SomeIcon size={18} weight="fill" />} label="Total widgets" title={String(stats.total)} caption="..." />
    {/* 2-3 more */}
</div>
```

### Charts — neutral colors, no grid, no hover highlight

**Colors:** never use hardcoded hex (`#6366f1`, `#22c55e`, etc.). Use a single neutral ink color at varying opacity:

```typescriptreact
const CHART_INK = "currentColor"
const PIE_COLORS_OPACITY = [0.8, 0.2]
```

Wrap each chart's container `div` with `text-text` so `currentColor` resolves to the theme's text color. Bars: `fill={CHART_INK} fillOpacity={0.7}`. Pie slices: `fill={CHART_INK} fillOpacity={PIE_COLORS_OPACITY[i % PIE_COLORS_OPACITY.length]}`.

**No strokes:** do not add `CartesianGrid`. Set `stroke="none"` on `Pie`. Set `axisLine={false} tickLine={false}` on `XAxis`/`YAxis`.

**No hover highlight:** every `Tooltip` gets `cursor={false}` (removes the highlight rectangle/line on hover — the tooltip text itself still appears).

**Tooltip theming** — recharts' tooltip defaults to a white card, which breaks dark mode. Always spread this shared style object onto every `Tooltip`:

```typescriptreact
const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperClassName: "!bg-pale !text-text !border !border-text/10 !rounded-lg !text-xs !px-3 !py-2 !shadow-lg",
}

// usage:
<Tooltip cursor={false} {...chartTooltipStyle} formatter={...} />
```

Layout: one wider bar/line chart + one narrower pie/donut chart side by side (`flex flex-col lg:flex-row gap-4`), each in a `rounded-lg border border-text/10 p-4` card.

### Toolbar — search/create, swapping to bulk-delete

```typescriptreact
<div className="py-4 border-b flex gap-3 border-text/10">
    {selectedWidgets.length > 0 ? (
        <div className="flex items-center justify-between w-full gap-3">
            <span className="text-sm text-text/60">
                {selectedWidgets.length} widget{selectedWidgets.length > 1 ? "s" : ""} selected
            </span>
            <div className="flex gap-3">
                <button type="button" onClick={() => setSelectedWidgets([])} className="h-11 px-5 rounded border border-text/10 text-text/70">
                    Cancel
                </button>
                <button type="button" onClick={deleteSelected} className="flex items-center gap-2 h-11 px-5 rounded bg-danger text-paper">
                    <TrashIcon size={16} weight="fill" />
                    Delete selected
                </button>
            </div>
        </div>
    ) : (
        <>
            <input className="bg-pale flex-1 rounded h-12 p-4 outline-none" placeholder="search for widgets" value={search} onChange={e => setSearch(e.target.value)} />
            <button type="button" onClick={() => { setEditingWidget(null); setModalOpen(true) }} className="flex items-center gap-3 p-4 h-12 bg-primary rounded text-paper">
                <PlusIcon />
                <span>Add widget</span>
            </button>
        </>
    )}
</div>
```

This is the "header delete option" pattern: the header/toolbar area itself swaps content based on whether anything is selected, rather than showing a separate persistent delete button.

### Table wiring

```typescriptreact
<Table
    data={filteredWidgets}
    overrides={overrides}
    onSelectionChange={setSelectedWidgets}
    renderRowActions={widget => (
        <RowActionsMenu
            onEdit={() => { setEditingWidget(widget); setModalOpen(true) }}
            onDelete={() => setWidgets(prev => prev.filter(w => w.ID !== widget.ID))}
        />
    )}
/>

<WidgetFormModal
    open={modalOpen}
    onClose={() => setModalOpen(false)}
    onSubmit={handleSubmit}
    initialValue={editingWidget}
/>
```

`Table`'s `onSelectionChange` prop fires the currently-selected row objects (not indices) whenever selection changes — wire it directly to the page's `setSelectedWidgets`.

---

## Critical `Table` implementation notes (read before touching `Table.tsx`)

`Table` derives `rows` directly from the `data` prop (`const rows = data ?? []`) — it does **not** mirror `data` into local state via `useEffect(() => setRows(data), [data])`. This matters because:

- Pages typically build their filtered array with `.filter()` inline every render (`const filteredWidgets = widgets.filter(...)`), which produces a **new array reference every render** even when the contents are unchanged.
- If `Table` mirrors that into state via an effect keyed on `[data]`, and a _second_ effect fires `onSelectionChange` keyed on `[selected, rows]`, the two effects can trigger each other in an infinite loop: new `data` reference → `setRows` → new `rows` reference → selection-report effect fires → parent's `setState` → parent re-renders → new `data` reference → repeat. This produces "Maximum update depth exceeded."
- The fix baked into the current `Table.tsx`: derive `rows` and `columns` directly from `data` (via `useMemo` keyed on a **primitive** derived value — e.g. `rows.length` or a joined key of `Object.keys(rows[0])` — never the array reference itself), and only fire `onSelectionChange` when the `selected` `Set` **instance** actually changed (guarded with a `useRef` holding the last-reported `Set`), not merely when `rows` changed reference.

**If you ever extend `Table`, preserve this discipline:** any `useEffect` that both reads a prop-derived array/object AND calls a prop callback that could cause the parent to pass a new array/object back in is a loop risk. Key effects on primitives (lengths, joined strings, ids) rather than object/array identity wherever the identity is expected to churn every render.

---

## Checklist for a new page

- [ ] `Widget extends Base` interface defined in the page file
- [ ] `forms/widget.tsx` — `WidgetFormValues`, `WidgetFormModalProps`, field components per data type (not generic inputs), custom `Dropdown` for any enum, `MODE_COPY` for create/edit diff
- [ ] No `text-white`/`bg-white` anywhere — use `text-paper`/`bg-paper`
- [ ] Page: search + create toolbar that swaps to a selection/bulk-delete bar
- [ ] `overrides` giving every column a friendly label, hiding internal fields, custom-rendering booleans/enums
- [ ] 3–4 `StatCard`s summarizing the entity list
- [ ] Two charts (bar/line + pie), neutral `currentColor`-based fills, no `CartesianGrid`, `stroke="none"` on `Pie`, `axisLine={false} tickLine={false}` on axes, `cursor={false}` + `chartTooltipStyle` on every `Tooltip`
- [ ] `Table` wired with `overrides`, `onSelectionChange`, `renderRowActions` using `RowActionsMenu`
- [ ] Modal wired with `open`/`onClose`/`onSubmit`/`initialValue`
