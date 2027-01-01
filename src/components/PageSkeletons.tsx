import type { ReactNode } from "react"
import Skeleton, { SkeletonChart } from "./Skeleton"
import { MANAGER_ROLE } from "../api/agent"
import { useAuthStore } from "../store/auth"

/**
 * Loading placeholders in the shape of each page. The pieces use the same
 * boxes, gaps and line heights as what they stand in for (StatCard,
 * ConsoleTable, Table, the settings rows…), so nothing moves when the real
 * thing arrives. Pages use the pieces while their data loads;
 * pageSkeleton() is shown while the page itself downloads.
 *
 * Changing a page's layout? Change its entry in PAGES too.
 */

const times = (n: number) => Array.from({ length: n }, (_, i) => i)
/** Uneven widths read as text rather than a grid of equal bars. */
const WIDTHS = ["w-32", "w-24", "w-36", "w-28", "w-40", "w-28"]
const width = (i: number) => WIDTHS[i % WIDTHS.length]

/** One line of text: `box` is the text's line height, `bar` the grey bar. */
const Line = ({ box = "h-5", bar = "h-3.5 w-32", className = "" }: { box?: string; bar?: string; className?: string }) => (
    <div className={`flex items-center max-w-full ${box} ${className}`}><Skeleton className={`max-w-full ${bar}`} /></div>
)

const Group = ({ className = "", children }: { className?: string; children: ReactNode }) => (
    <div role="status" aria-label="Loading" className={className}>{children}</div>
)

/** A page's heading, its line of explanation, and what sits on the right. */
export const SkeletonTitle = ({ action, sub = true }: { action?: "search" | "buttons" | "button" | "date"; sub?: boolean }) => (
    <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
            <Line box="h-7" bar="h-5 w-44" />
            {sub && <Line bar="h-3.5 w-72" />}
        </div>
        {action === "search" && <Skeleton className="h-10 w-full sm:w-72" />}
        {action === "date" && <Skeleton className="h-10 w-full sm:w-56" />}
        {action === "button" && <Skeleton className="h-10 w-28" />}
        {action === "buttons" && <div className="flex gap-2"><Skeleton className="h-10 w-20" /><Skeleton className="h-10 w-32" /></div>}
    </div>
)

/** Same box as StatCard. */
export const SkeletonStatCards = ({ count = 4, className = "flex flex-wrap gap-3" }: { count?: number; className?: string }) => (
    <Group className={className}>
        {times(count).map(i => (
            <div key={i} className="flex-1 min-w-[calc(50%-0.375rem)] sm:min-w-[180px] rounded-xl bg-pale p-4 sm:p-5 flex flex-col gap-2 sm:gap-3">
                <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-9 w-9 shrink-0" />
                </div>
                <Skeleton className="h-[18px] sm:h-6 w-2/3" />
                <Line box="h-4" bar="h-3 w-1/2" />
            </div>
        ))}
    </Group>
)

/** A card with a small heading and a chart. */
export const SkeletonChartCard = ({ height = 220, bars, legend, className = "" }: {
    height?: number | string; bars?: number; legend?: boolean; className?: string
}) => (
    <div className={`rounded-xl p-4 bg-pale min-w-0 ${className}`}>
        <Line bar="h-3.5 w-40" className="mb-4" />
        <SkeletonChart height={height} bars={bars} />
        {legend && <div className="flex justify-center gap-6 pt-2"><Line box="h-4" bar="h-3 w-20" /><Line box="h-4" bar="h-3 w-20" /></div>}
    </div>
)

/** A name with a smaller line under it, and a photo when there is one. */
const Who = ({ i, avatar }: { i: number; avatar?: boolean }) => (
    <div className="flex items-center gap-3 min-w-0">
        {avatar && <Skeleton className="h-9 w-9 shrink-0 !rounded-full" />}
        <div className="min-w-0">
            <Line bar={`h-3.5 ${width(i)}`} />
            <Line box="h-4" bar="h-3 w-24" />
        </div>
    </div>
)

/** Rows for a <tbody>, one cell per column (ConsoleTable). */
export const SkeletonTableRows = ({ rows = 6, right = [], avatar }: {
    rows?: number
    /** Per column: whether it is right-aligned. */
    right: boolean[]
    avatar?: boolean
}) => (
    <>
        {times(rows).map(r => (
            <tr key={r} aria-hidden>
                {right.map((isRight, c) => (
                    <td key={c} className="px-4 py-3 align-middle">
                        {c === 0 ? <Who i={r} avatar={avatar} /> : <Skeleton className={`h-3.5 ${c % 2 ? "w-16" : "w-20"} ${isRight ? "ml-auto" : ""}`} />}
                    </td>
                ))}
            </tr>
        ))}
    </>
)

/** Phones: the cards that stand in for a table's rows. */
export const SkeletonCards = ({ rows = 4, avatar, figures = 0, footer }: {
    rows?: number
    avatar?: boolean
    /** Label-and-value pairs under the name, two to a line. */
    figures?: number
    /** One more line at the bottom. */
    footer?: boolean
}) => (
    <Group className="flex flex-col gap-3">
        {times(rows).map(r => (
            <div key={r} className="rounded-xl p-4 flex flex-col gap-3 bg-pale">
                <div className="flex items-start justify-between gap-3">
                    <Who i={r} avatar={avatar} />
                    <Skeleton className="h-5 w-16 shrink-0" />
                </div>
                {figures > 0 && (
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        {times(figures).map(i => <div key={i}><Line box="h-4" bar="h-3 w-16" /><Line bar="h-3.5 w-24" /></div>)}
                    </div>
                )}
                {footer && <Line box="h-4" bar="h-3 w-40" />}
            </div>
        ))}
    </Group>
)

/** A console list: cards on phones, a table from tablets up. */
const ConsoleList = ({ cols, avatar, figures, footer }: { cols: number; avatar?: boolean; figures?: number; footer?: boolean }) => (
    <>
        <div className="md:hidden"><SkeletonCards avatar={avatar} figures={figures} footer={footer} /></div>
        <div className="hidden md:block rounded-xl overflow-hidden bg-pale">
            <table className="w-full">
                <thead className="bg-text/[0.04]">
                    <tr>{times(cols).map(c => <th key={c} className="px-4 py-3"><Line box="h-4" bar="h-3 w-16" /></th>)}</tr>
                </thead>
                <tbody className="divide-y divide-text/[0.06]"><SkeletonTableRows right={times(cols).map(() => false)} avatar={avatar} /></tbody>
            </table>
        </div>
    </>
)

/** The owner dashboard's table (Table.tsx): no panel behind it. */
export const SkeletonDataTable = ({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) => (
    <Group className="w-full">
        <div className="md:hidden"><SkeletonCards rows={4} figures={4} /></div>
        <table className="hidden md:table w-full">
            <thead><tr>{times(cols).map(c => <th key={c} className="px-3 pb-3"><Line bar="h-3 w-16" /></th>)}</tr></thead>
            <tbody>
                {times(rows).map(r => (
                    <tr key={r}>{times(cols).map(c => <td key={c} className="px-3 py-3"><Line box="h-6" bar={`h-3.5 ${c === 0 ? width(r) : "w-20"}`} /></td>)}</tr>
                ))}
            </tbody>
        </table>
    </Group>
)

/** Rows inside a card that is already there: two lines left, something right. */
export const SkeletonRows = ({ rows = 4, icon, end = "amount" }: {
    rows?: number
    /** A round picture or icon in front. */
    icon?: boolean
    end?: "amount" | "pill" | "button"
}) => (
    <Group className="divide-y divide-text/5">
        {times(rows).map(r => (
            <div key={r} className="flex items-center justify-between gap-4 px-4 py-3">
                <Who i={r} avatar={icon} />
                {end === "amount" && <div className="shrink-0 flex flex-col items-end"><Line bar="h-3.5 w-20" /><Line box="h-4" bar="h-3 w-12" /></div>}
                {end === "pill" && <Skeleton className="h-5 w-16 shrink-0" />}
                {end === "button" && <Skeleton className="h-9 w-20 shrink-0" />}
            </div>
        ))}
    </Group>
)

/** Label left, value right, in a card that is already there. */
export const SkeletonFacts = ({ rows = 5, className = "py-2.5" }: { rows?: number; className?: string }) => (
    <Group className="divide-y divide-text/5">
        {times(rows).map(r => (
            <div key={r} className={`flex items-center justify-between gap-4 ${className}`}><Line bar={`h-3.5 ${width(r)}`} /><Line bar="h-3.5 w-20" /></div>
        ))}
    </Group>
)

const SettingRow = ({ i, control }: { i: number; control: "field" | "switch" }) => (
    <div className={`flex gap-3 px-4 py-4 justify-between ${control === "switch" ? "items-center" : "flex-col sm:flex-row sm:items-center"}`}>
        <div className="min-w-0 flex-1">
            <Line bar={`h-3.5 ${width(i)}`} />
            <Line box="h-4" bar="h-3 w-64" />
        </div>
        {control === "switch" ? <Skeleton className="h-6 w-11 shrink-0 !rounded-full" /> : <Skeleton className="h-11 w-full sm:w-64 shrink-0" />}
    </div>
)

/** Cards of settings: a heading, then a row per setting with its control. */
export const SkeletonSettings = ({ sections = [4, 3], control = "field", heading = true }: {
    /** Rows in each card. */
    sections?: number[]
    control?: "field" | "switch" | "mixed"
    heading?: boolean
}) => (
    <Group className="flex flex-col gap-6">
        {sections.map((rows, s) => (
            <div key={s} className="rounded-xl bg-pale">
                {heading && <div className="px-4 py-3"><Line box="h-6" bar="h-4 w-36" /><Line box="h-4" bar="h-3 w-56" /></div>}
                <div className="divide-y divide-text/5">
                    {times(rows).map(i => <SettingRow key={i} i={i + s} control={control === "mixed" ? (i % 2 ? "switch" : "field") : control} />)}
                </div>
            </div>
        ))}
    </Group>
)

/** Cards with a heading and labelled fields, two to a line. */
export const SkeletonFieldCards = ({ cards = 2, fields = 4 }: { cards?: number; fields?: number }) => (
    <>
        {times(cards).map(c => (
            <div key={c} className="rounded-xl bg-pale p-4 flex flex-col gap-4">
                <div><Line box="h-6" bar="h-4 w-36" /><Line box="h-4" bar="h-3 w-24" /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                    {times(fields).map(f => <div key={f} className="flex flex-col gap-1"><Line bar="h-3 w-24" /><Skeleton className="h-11 w-full" /></div>)}
                </div>
            </div>
        ))}
    </>
)

const Buttons = ({ count, size = "h-9 w-20" }: { count: number; size?: string }) => (
    <div className="flex flex-wrap gap-2">{times(count).map(i => <Skeleton key={i} className={size} />)}</div>
)

/** Search on the left, buttons on the right, above a table. */
const Toolbar = ({ buttons = 2 }: { buttons?: number }) => (
    <div className="py-2 flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-12 w-full sm:max-w-sm" />
        <Buttons count={buttons} size="h-10 w-28" />
    </div>
)

const Panel = ({ className = "", children }: { className?: string; children: ReactNode }) => (
    <div className={`rounded-xl bg-pale min-w-0 ${className}`}>{children}</div>
)

/* ---------- Used by a page for its data, and below for the page ---------- */

export const OverviewSkeleton = () => (
    <>
        <SkeletonStatCards />
        <SkeletonStatCards />
        <SkeletonChartCard height={260} bars={14} legend />
    </>
)

export const WalletSkeleton = () => (
    <>
        <SkeletonStatCards className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3" />
        <Panel className="px-4 py-2"><SkeletonFacts /></Panel>
    </>
)

export const MessagesSkeleton = () => (
    <>
        <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1].map(i => (
                <Panel key={i} className="p-4 flex items-center justify-between gap-3">
                    <div><Line box="h-6" bar="h-4 w-16" /><Line box="h-4" bar="h-3 w-12" /></div>
                    <Line bar="h-3.5 w-24" />
                </Panel>
            ))}
        </div>
        <SkeletonSettings sections={[5]} heading={false} />
    </>
)

export const SmsSkeleton = () => (
    <>
        <Panel className="p-4 flex flex-col gap-3">
            <div className="grid gap-4 sm:grid-cols-2">
                {[0, 1].map(i => <div key={i} className="flex flex-col gap-1"><Line bar="h-3 w-24" /><Skeleton className="h-12 w-full" /></div>)}
            </div>
            <Line box="h-4" bar="h-3 w-80" />
        </Panel>
        <SkeletonFieldCards />
    </>
)

export const RequestsSkeleton = () => (
    <Group className="flex flex-col gap-3">
        {times(3).map(i => (
            <Panel key={i} className="p-4 sm:p-5 flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><Buttons count={2} size="h-5 w-20" /><div className="mt-3"><Who i={i} avatar /></div></div>
                    <Buttons count={2} size="h-9 w-28" />
                </div>
                <Skeleton className="h-11 w-full" />
                <div className="flex gap-2"><Skeleton className="h-10 flex-1" /><Skeleton className="h-10 w-24" /></div>
            </Panel>
        ))}
    </Group>
)

export const TenantSkeleton = () => (
    <Group className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-4">
                <Skeleton className="h-16 w-16 shrink-0 !rounded-full" />
                <div><Line box="h-7" bar="h-4 w-36" /><Line bar="h-3.5 w-44" /><Line box="h-4" bar="h-3 w-24" /></div>
            </div>
            <Skeleton className="h-5 w-16" />
        </div>
        <Skeleton className="h-11 w-full" />
        <div className="grid grid-cols-2 gap-2">
            {times(4).map(i => <div key={i} className="rounded-lg bg-text/[0.05] px-3 py-2"><Line box="h-4" bar="h-3 w-20" /><Line box="h-6" bar="h-3.5 w-24" /></div>)}
        </div>
        <SkeletonSettings sections={[1, 4]} control="switch" />
    </Group>
)

export const DashboardSkeleton = () => (
    <Group className="flex flex-col gap-5">
        <SkeletonTitle action="date" />
        <SkeletonStatCards className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Panel className="lg:col-span-2 p-5 sm:p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between"><Line box="h-7" bar="h-4 w-28" /><Skeleton className="h-9 w-28" /></div>
                <SkeletonChart height={256} bars={10} />
                <div className="flex justify-center gap-6 pt-2">{times(3).map(i => <Line key={i} box="h-4" bar="h-3 w-16" />)}</div>
            </Panel>
            <Panel className="p-5 sm:p-6 flex flex-col gap-4">
                <Line box="h-7" bar="h-4 w-32" />
                <div className="-mx-4"><SkeletonRows rows={5} icon /></div>
            </Panel>
        </div>
    </Group>
)

/* ---------- Whole pages ---------- */

const Page = ({ className = "gap-6", children }: { className?: string; children: ReactNode }) => (
    <Group className={`flex flex-col ${className}`}>{children}</Group>
)

const SUPER: Record<string, () => ReactNode> = {
    "": () => <Page><SkeletonTitle /><OverviewSkeleton /></Page>,
    tenants: () => <Page><SkeletonTitle action="search" /><ConsoleList cols={7} avatar figures={4} /></Page>,
    routers: () => <Page><SkeletonTitle action="search" /><ConsoleList cols={5} footer /></Page>,
    payouts: () => <Page><SkeletonTitle action="search" /><Buttons count={4} /><ConsoleList cols={7} avatar footer /></Page>,
    support: () => <Page className="gap-6 max-w-4xl"><SkeletonTitle action="search" /><Buttons count={3} /><RequestsSkeleton /></Page>,
    wallet: () => <Page><SkeletonTitle action="button" /><WalletSkeleton /><Line box="h-6" bar="h-4 w-28" /><Panel><SkeletonRows rows={3} /></Panel></Page>,
    map: () => (
        <Page className="gap-5">
            <SkeletonTitle action="search" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {times(4).map(i => <Panel key={i} className="p-4 flex flex-col gap-1"><Line box="h-4" bar="h-3 w-20" /><Line box="h-7" bar="h-5 w-16" /><Line box="h-4" bar="h-3 w-24" /></Panel>)}
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-4">
                <Skeleton className="h-[60vh] min-h-[360px] !rounded-xl" />
                <Panel className="p-4 self-start"><Line bar="h-3.5 w-32" /><div className="-mx-4"><SkeletonRows rows={5} end="pill" /></div></Panel>
            </div>
        </Page>
    ),
    messages: () => <Page className="gap-6 max-w-3xl"><SkeletonTitle action="buttons" /><MessagesSkeleton /></Page>,
    sms: () => <Page className="gap-6 max-w-3xl"><SkeletonTitle action="buttons" /><SmsSkeleton /></Page>,
    policy: () => <Page className="gap-6 max-w-3xl"><SkeletonTitle action="buttons" /><SkeletonSettings control="mixed" sections={[4, 3, 3]} /></Page>,
    settings: () => <Page className="gap-6 max-w-3xl"><SkeletonTitle action="buttons" /><Skeleton className="h-11" /><SkeletonSettings sections={[4, 4, 3]} /></Page>,
    testing: () => (
        <Page className="gap-6 max-w-3xl">
            <SkeletonTitle />
            {times(4).map(i => (
                <Panel key={i} className="p-4 flex flex-col gap-4">
                    <div><Line box="h-6" bar="h-4 w-36" /><Line box="h-4" bar="h-3 w-72" /></div>
                    <Skeleton className="h-10 w-40" />
                </Panel>
            ))}
        </Page>
    ),
    development: () => <Page className="gap-4 max-w-xl"><SkeletonTitle /><Skeleton className="h-11 w-28" /></Page>,
    profile: () => <Profile />,
}

const Profile = () => (
    <Page className="gap-5 sm:gap-6 w-full max-w-5xl">
        <Panel className="px-4 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <Skeleton className="h-20 w-20 shrink-0 !rounded-full" />
            <div><Line box="h-8" bar="h-6 w-48" /><Line bar="h-3.5 w-56" /><div className="mt-3"><Buttons count={2} size="h-5 w-20" /></div></div>
        </Panel>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 items-start">
            {times(4).map(i => <Panel key={i} className="p-4 sm:p-6 flex flex-col gap-5"><Line box="h-6" bar="h-4 w-36" /><SkeletonFacts rows={3} className="py-3" /></Panel>)}
        </div>
    </Page>
)

const MySales = () => (
    <Page>
        <SkeletonTitle action="date" />
        <SkeletonStatCards count={5} />
        <SkeletonChartCard height={224} />
        <div className="flex flex-col gap-3"><Skeleton className="h-12 w-full lg:max-w-sm" /><Panel><SkeletonRows rows={5} /></Panel></div>
    </Page>
)

const MyVouchers = () => (
    <Page className="gap-5">
        <SkeletonTitle />
        <Buttons count={4} size="h-10 w-24" />
        <Skeleton className="h-12 w-full lg:max-w-sm" />
        <Panel><SkeletonRows rows={6} end="pill" /></Panel>
    </Page>
)

const TABS = <div className="flex gap-6">{times(3).map(i => <Line key={i} bar="h-3.5 w-16" />)}</div>

const ADMIN: Record<string, () => ReactNode> = {
    "": () => <DashboardSkeleton />,
    sales: () => (
        <Page className="gap-4 sm:gap-6">
            <SkeletonStatCards count={3} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" />
            <SkeletonChartCard height={320} />
            <Toolbar />
            <SkeletonDataTable cols={6} />
        </Page>
    ),
    vouchers: () => (
        <Page>
            <SkeletonStatCards count={3} />
            <div className="flex flex-col lg:flex-row gap-4"><SkeletonChartCard height={200} className="flex-1" /><SkeletonChartCard height={200} bars={4} className="w-full lg:w-1/3" /></div>
            {TABS}
            <Toolbar buttons={3} />
            <SkeletonDataTable cols={6} />
        </Page>
    ),
    packages: () => (
        <Page>
            <SkeletonTitle />
            <SkeletonStatCards />
            <div className="flex flex-col lg:flex-row gap-4"><SkeletonChartCard height={224} className="flex-1" /><SkeletonChartCard height={224} bars={4} className="w-full lg:w-72" /></div>
            <Toolbar buttons={1} />
            <SkeletonDataTable cols={6} />
        </Page>
    ),
    transactions: () => <Page><SkeletonStatCards count={2} /><SkeletonChartCard />{TABS}<Toolbar /><SkeletonDataTable /></Page>,
    disbursements: () => <Page><SkeletonStatCards count={2} /><SkeletonChartCard height={240} />{TABS}<Toolbar /><SkeletonDataTable /></Page>,
    collections: () => <Page><SkeletonTitle action="date" /><SkeletonStatCards count={3} /><Panel><SkeletonRows rows={5} icon end="button" /></Panel></Page>,
    pppoe: () => (
        <Page className="gap-5">
            <SkeletonTitle />
            <Skeleton className="h-11 w-full sm:w-72" />
            <div className="flex flex-wrap justify-between gap-3"><Skeleton className="h-10 w-full sm:w-72" /><Skeleton className="h-10 w-36" /></div>
            <ConsoleList cols={6} footer />
        </Page>
    ),
    router: () => (
        <Page>
            <div className="flex flex-wrap items-start justify-between gap-4"><SkeletonTitle /><Buttons count={useAuthStore.getState().user?.role === MANAGER_ROLE ? 1 : 4} size="h-10 w-28" /></div>
            <SkeletonStatCards />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4"><SkeletonChartCard height={224} legend /><SkeletonChartCard height={224} legend /></div>
            <SkeletonChartCard />
        </Page>
    ),
    analytics: () => (
        <Page>
            <SkeletonTitle action="date" />
            <SkeletonStatCards count={5} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4"><SkeletonChartCard height={240} legend /><SkeletonChartCard height={240} /></div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <Panel className="p-4"><Line bar="h-3.5 w-32" /><SkeletonFacts rows={4} /></Panel>
                <Panel className="lg:col-span-2"><div className="px-4 py-3"><Line bar="h-3.5 w-32" /></div><SkeletonRows rows={4} /></Panel>
            </div>
        </Page>
    ),
    remote: () => <Page><SkeletonTitle /><Skeleton className="h-12 w-full" /><Panel className="px-5 py-4"><Who i={0} avatar /><SkeletonFacts rows={5} className="py-3" /></Panel></Page>,
    users: () => <Page className="gap-4"><SkeletonTitle /><Toolbar /><SkeletonDataTable /></Page>,
    roles: () => <Page className="gap-4"><SkeletonTitle /><Toolbar buttons={0} /><SkeletonDataTable cols={4} /></Page>,
    support: () => (
        <Page className="gap-5 sm:gap-6">
            <SkeletonTitle sub={false} />
            <SkeletonStatCards />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {[0, 1].map(i => <Panel key={i} className="p-4 sm:p-5 flex flex-col gap-4"><Line box="h-7" bar="h-4 w-36" />{i === 0 && <Skeleton className="h-12 w-full" />}<div className="-mx-4"><SkeletonRows rows={3} /></div></Panel>)}
            </div>
            <SkeletonChartCard height={240} />
        </Page>
    ),
    settings: () => (
        <Page>
            <div><Line box="h-8" bar="h-6 w-32" /><Line bar="h-3.5 w-60" /></div>
            <div className="flex gap-6 overflow-hidden py-3">{times(5).map(i => <Line key={i} bar="h-3.5 w-20" className="shrink-0" />)}</div>
            <SettingsTabSkeleton />
        </Page>
    ),
    profile: () => <Profile />,
    "my-sales": () => <MySales />,
    "my-vouchers": () => <MyVouchers />,
}

/** One tab of the owner's settings. */
export const SettingsTabSkeleton = () => <Group className="flex flex-col gap-4"><SkeletonFieldCards cards={1} fields={4} /><SkeletonSettings sections={[2]} control="switch" /></Group>

const AGENT: Record<string, () => ReactNode> = {
    "": () => <MySales />,
    vouchers: () => <MyVouchers />,
    account: () => (
        <Page className="gap-6 max-w-xl">
            <SkeletonTitle />
            <Panel className="p-5 flex justify-center"><Skeleton className="h-20 w-20 !rounded-full" /></Panel>
            <Panel className="p-5"><SkeletonFacts rows={4} /></Panel>
            <SkeletonFieldCards cards={1} fields={2} />
        </Page>
    ),
}

const PAGES: Record<string, Record<string, () => ReactNode>> = { super: SUPER, admin: ADMIN, agent: AGENT }

/** The placeholder for the page at this address, while it downloads. */
export const pageSkeleton = (pathname: string): ReactNode => {
    const [, section, page = ""] = pathname.split("/")
    return PAGES[section]?.[page]?.()
}
