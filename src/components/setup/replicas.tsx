import { CSSProperties, ReactNode, useLayoutEffect, useRef, useState } from "react"
import {
    AppWindowIcon, ArrowUUpLeftIcon, ArrowUUpRightIcon, ArrowsSplitIcon, BroadcastIcon, ChartLineUpIcon, CircleIcon,
    DotsThreeVerticalIcon, FileTextIcon, FolderSimpleIcon, GearIcon, GraphIcon, LifebuoyIcon, MagicWandIcon, MonitorIcon,
    NotepadIcon, SlidersIcon, StackIcon, TerminalWindowIcon, TreeStructureIcon, UserIcon, WifiHighIcon, WrenchIcon,
} from "@phosphor-icons/react"

/**
 * Replicas of the WinBox and WebFig screens, built to the pixel layout of
 * reference screenshots (WinBox 3.40 / 6.45.9 and WebFig 7.23) so the clips
 * can animate them: type into fields, click buttons, print command output.
 * Each replica is laid out at its native size in CSS px and scaled to fit by
 * <Fit>. They are illustrations only: nothing here is interactive.
 */

/* ------------------------------------------------------------------ */
/* Scaling and overlays                                                */
/* ------------------------------------------------------------------ */

/** Renders `children` at w x h px, scaled (up or down) to fit its box, centred. */
export const Fit = ({ w, h, children }: { w: number; h: number; children: ReactNode }) => {
    const ref = useRef<HTMLDivElement>(null)
    const [k, setK] = useState(0)
    useLayoutEffect(() => {
        const el = ref.current
        if (!el) return
        const update = () => setK(Math.min(el.clientWidth / w, el.clientHeight / h))
        update()
        const ro = new ResizeObserver(update)
        ro.observe(el)
        return () => ro.disconnect()
    }, [w, h])
    return (
        <div ref={ref} className="relative h-full w-full overflow-hidden">
            <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-1/2 select-none"
                style={{ width: w, height: h, transform: `translate(-50%, -50%) scale(${k})`, visibility: k ? "visible" : "hidden" }}
            >
                {children}
            </div>
        </div>
    )
}

const PRIMARY = "#1e8c78"
const glide = "0.7s cubic-bezier(.4,0,.2,1)"

/** Pulsing highlight around a box, in the replica's px. */
export const Ring = ({ x, y, w, h, show = true, radius = 6, width = 3 }: { x: number; y: number; w: number; h: number; show?: boolean; radius?: number; width?: number }) => (
    <div
        className="absolute animate-pulse"
        style={{ left: x - 4, top: y - 4, width: w + 8, height: h + 8, borderRadius: radius, boxShadow: `0 0 0 ${width}px ${PRIMARY}`, opacity: show ? 1 : 0, transition: "opacity .3s", zIndex: 20 }}
    />
)

/** Mouse pointer (tip at x, y) or fingertip (centred on x, y) that glides between targets. */
export const Pointer = ({ x, y, kind = "arrow", click, size = 1, show = true }: { x: number; y: number; kind?: "arrow" | "finger"; click?: boolean; size?: number; show?: boolean }) => (
    <div className="absolute" style={{ left: x, top: y, transition: `left ${glide}, top ${glide}, opacity .3s`, opacity: show ? 1 : 0, zIndex: 30 }}>
        {click && (
            <span
                key={`${x}-${y}`}
                className="tap-ripple absolute rounded-full"
                style={{ left: -18 * size, top: -18 * size, width: 36 * size, height: 36 * size, background: "rgba(30,140,120,.4)" }}
            />
        )}
        {kind === "arrow" ? (
            <svg viewBox="0 0 14 20" width={14 * size * 1.25} height={20 * size * 1.25} className="relative block">
                <path d="M0 0 L0 17 L4.6 12.6 L7.8 19.6 L10.6 18.4 L7.4 11.4 L13.4 11.4 Z" fill="#111" stroke="#fff" strokeWidth={1.3} strokeLinejoin="round" />
            </svg>
        ) : (
            <span
                className="absolute block rounded-full"
                style={{ left: -11 * size, top: -11 * size, width: 22 * size, height: 22 * size, background: "rgba(255,255,255,.85)", boxShadow: `0 0 0 ${3 * size}px ${PRIMARY}, 0 2px 8px rgba(0,0,0,.3)` }}
            />
        )}
    </div>
)

/** Positioned box helper (all replicas use absolute px layout). */
const B = ({ x, y, w, h, style, children, className }: { x: number; y: number; w?: number; h?: number; style?: CSSProperties; children?: ReactNode; className?: string }) => (
    <div className={className} style={{ position: "absolute", left: x, top: y, width: w, height: h, ...style }}>{children}</div>
)

/** Text vertically centred in a row of height h. */
const T = ({ x, y, h = 16, w, align = "left", style, children }: { x: number; y: number; h?: number; w?: number; align?: "left" | "right" | "center"; style?: CSSProperties; children: ReactNode }) => (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, display: "flex", alignItems: "center", justifyContent: align === "right" ? "flex-end" : align === "center" ? "center" : "flex-start", whiteSpace: "pre", ...style }}>
        {children}
    </div>
)

/* ------------------------------------------------------------------ */
/* WinBox (3.x, Windows 11)                                            */
/* ------------------------------------------------------------------ */

const WB_FONT = '"Segoe UI", Tahoma, Arial, sans-serif'
const WB_MONO = '"Courier New", Courier, monospace'
const WB_FACE = "#f0f0f0"
const WB_EDGE = "#a0a0a0"
const WB_BTN: CSSProperties = { background: "#e1e1e1", border: "1px solid #adadad", display: "flex", alignItems: "center", justifyContent: "center" }
const WB_INPUT: CSSProperties = { background: "#fff", border: "1px solid #7a7a7a", display: "flex", alignItems: "center", paddingLeft: 2, overflow: "hidden", whiteSpace: "pre" }

/** Windows 11 caption bar: icon, title, minimise / maximise / close. */
const WinCaption = ({ w, h, title, iconY = 4 }: { w: number; h: number; title: string; iconY?: number }) => (
    <B x={0} y={0} w={w} h={h} style={{ background: "#fff" }}>
        <B x={4} y={iconY} w={16} h={16} style={{ borderRadius: 8, background: "radial-gradient(circle at 35% 35%, #8fc3ff 0, #2c6fd1 60%, #1a4fa3 100%)" }} />
        <T x={26} y={0} h={h - 2} style={{ fontSize: 12 }}>{title}</T>
        <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
            <line x1={w - 116} y1={h / 2} x2={w - 106} y2={h / 2} stroke="#000" strokeWidth={1} />
            <rect x={w - 71.5} y={h / 2 - 5.5} width={10} height={10} fill="none" stroke="#000" strokeWidth={1} />
            <path d={`M${w - 26} ${h / 2 - 5} l10 10 M${w - 16} ${h / 2 - 5} l-10 10`} stroke="#000" strokeWidth={1} />
        </svg>
    </B>
)

const Check = ({ x, y, on }: { x: number; y: number; on: boolean }) => (
    <B x={x} y={y} w={13} h={13} style={{ border: "1px solid #333", background: "#fff" }}>
        {on && (
            <svg viewBox="0 0 11 11" width={11} height={11}>
                <path d="M2 5.6 L4.4 8 L9 3" fill="none" stroke="#000" strokeWidth={1.6} />
            </svg>
        )}
    </B>
)

export const WINBOX_LOGIN = { w: 658, h: 559 }
/** Targets in the WinBox login replica, for rings and the pointer. */
export const WBL = {
    neighborsTab: { x: 57, y: 207, w: 65, h: 26 },
    row: { x: 0, y: 280, w: 579, h: 15 },
    fields: { x: 83, y: 79, w: 436, h: 43 },
    connect: { x: 462, y: 138, w: 58, h: 24 },
}

export const WinboxLogin = ({ login = "admin", password = "••••••••", selected = false }: { login?: string; password?: string; selected?: boolean }) => {
    const cols = [
        { x: 0, w: 119, t: "MAC Address", sort: true }, { x: 119, w: 120, t: "IP Address", sort: true }, { x: 239, w: 100, t: "Identity" },
        { x: 339, w: 60, t: "Version" }, { x: 399, w: 100, t: "Board" }, { x: 499, w: 80, t: "Uptime" }, { x: 579, w: 65, t: "" },
    ]
    return (
        <div style={{ position: "relative", width: 658, height: 559, background: "#fff", fontFamily: WB_FONT, fontSize: 12, color: "#000", overflow: "hidden" }}>
            <WinCaption w={658} h={26} title="WinBox (64bit) v3.40 (Addresses)" />
            <T x={3} y={28} h={18}>File</T>
            <T x={35} y={28} h={18}>Tools</T>

            <B x={0} y={47} w={658} h={154} style={{ background: WB_FACE }} />
            {[["Connect To:", 57], ["Login:", 80], ["Password:", 103]].map(([t, y]) => (
                <T key={t} x={0} y={y as number} w={79} h={19} align="right">{t}</T>
            ))}
            <B x={83} y={57} w={436} h={19} style={WB_INPUT}>
                <span style={{ background: "#0078d7", color: "#fff", padding: "0 1px" }}>20.20.20.20</span>
            </B>
            <B x={83} y={80} w={436} h={19} style={WB_INPUT}>{login}</B>
            <B x={83} y={103} w={436} h={19} style={{ ...WB_INPUT, letterSpacing: -1 }}>{password.replace(/./g, "*")}</B>
            <Check x={529} y={60} on />
            <T x={545} y={57} h={19}>Keep Password</T>
            <Check x={529} y={83} on={false} />
            <T x={545} y={80} h={19}>Open In New Window</T>
            <Check x={529} y={106} on />
            <T x={545} y={103} h={19}>Auto Reconnect</T>
            <B x={7} y={127} w={644} h={2} style={{ borderTop: `1px solid ${WB_EDGE}`, borderBottom: "1px solid #fff" }} />
            <B x={82} y={138} w={58} h={24} style={WB_BTN}>Add/Set</B>
            <B x={339} y={138} w={116} h={24} style={WB_BTN}>Connect To RoMON</B>
            <B x={462} y={138} w={58} h={24} style={{ ...WB_BTN, border: "2px solid #2b2b2b" }}>Connect</B>
            <B x={0} y={180} w={658} h={1} style={{ background: WB_EDGE }} />
            <B x={0} y={200} w={658} h={1} style={{ background: WB_EDGE }} />

            {/* tabs */}
            <B x={0} y={201} w={658} h={32} style={{ background: "#fff" }} />
            <B x={1} y={210} w={56} h={23} style={{ background: WB_FACE, border: "1px solid #d9d9d9", borderBottom: "none" }} />
            <T x={1} y={211} w={56} h={22} align="center">Managed</T>
            <B x={57} y={207} w={65} h={26} style={{ background: "#fff", border: "1px solid #d9d9d9", borderBottom: "none" }} />
            <T x={57} y={208} w={65} h={24} align="center">Neighbors</T>
            <B x={0} y={232} w={658} h={1} style={{ background: "#d9d9d9" }} />

            {/* toolbar */}
            <B x={1} y={236} w={20} h={22} style={WB_BTN}>
                <svg viewBox="0 0 14 14" width={14} height={14}><path d="M1 2 H13 L8.3 7.6 V12.5 L5.7 11 V7.6 Z" fill="none" stroke="#333" strokeWidth={1.1} /></svg>
            </B>
            <B x={29} y={236} w={54} h={22} style={WB_BTN}>Refresh</B>
            <B x={519} y={239} w={60} h={17} style={{ ...WB_INPUT, color: "#9a9a9a", fontStyle: "italic" }}>Find</B>
            <B x={586} y={239} w={55} h={17} style={WB_INPUT}>all</B>
            <B x={641} y={239} w={15} h={17} style={{ ...WB_BTN, fontSize: 8 }}>▼</B>

            {/* list */}
            {cols.map(c => (
                <B key={c.x} x={c.x} y={263} w={c.w} h={17} style={{ borderRight: "1px solid #e5e5e5", borderBottom: "1px solid #e5e5e5" }}>
                    <T x={2} y={0} h={17}>{c.t}</T>
                    {c.sort && <T x={c.w - 10} y={0} h={15} style={{ color: "#9a9a9a", fontSize: 9 }}>/</T>}
                </B>
            ))}
            <T x={644} y={263} w={14} h={17} align="center" style={{ fontSize: 9 }}>▼</T>
            <B x={0} y={280} w={579} h={15} style={{ background: selected ? "#cce8ff" : "transparent", borderBottom: "1px solid #e5e5e5", transition: "background .2s" }} />
            <T x={3} y={280} h={15}>DC:2C:6E:A0:14:F5</T>
            <T x={122} y={280} h={15}>20.20.20.20</T>
            <T x={242} y={280} h={15}>MikroTik</T>
            <T x={342} y={280} h={15}>6.49.15 (...</T>
            <T x={402} y={280} h={15}>RB750Gr3</T>
            <T x={499} y={280} w={78} h={15} align="right">1d 01:05:08</T>

            <B x={0} y={535} w={658} h={24} style={{ background: WB_FACE, borderTop: `1px solid ${WB_EDGE}` }} />
            <T x={4} y={536} h={20}>1 item</T>
        </div>
    )
}

export const WINBOX_TERMINAL = { w: 761, h: 499 }
export const WBT = {
    newTerminal: { x: 22, y: 402, w: 117, h: 19 },
    /** Where the prompt line sits (the command is typed here). */
    prompt: { x: 152, y: 462, w: 576, h: 15 },
    inside: { x: 440, y: 300 },
}

const MENU: { t: string; icon: ReactNode; sub?: boolean }[] = [
    { t: "Quick Set", icon: <MagicWandIcon size={15} color="#7a5a2a" weight="fill" /> },
    { t: "CAPsMAN", icon: <WifiHighIcon size={15} color="#555" weight="bold" /> },
    { t: "Interfaces", icon: <StackIcon size={15} color="#2e8b3e" weight="fill" /> },
    { t: "Wireless", icon: <WifiHighIcon size={15} color="#555" weight="bold" /> },
    { t: "Bridge", icon: <TreeStructureIcon size={15} color="#2f6fcf" weight="fill" /> },
    { t: "PPP", icon: <MonitorIcon size={15} color="#2f6fcf" weight="fill" /> },
    { t: "Mesh", icon: <GraphIcon size={15} color="#2f6fcf" weight="bold" /> },
    { t: "IP", icon: <span style={{ fontSize: 7, border: "1px solid #666", padding: "0 1px", lineHeight: "9px" }}>255</span>, sub: true },
    { t: "MPLS", icon: <ArrowsSplitIcon size={15} color="#888" weight="bold" />, sub: true },
    { t: "Routing", icon: <ArrowsSplitIcon size={15} color="#2f6fcf" weight="bold" />, sub: true },
    { t: "System", icon: <GearIcon size={15} color="#666" weight="fill" />, sub: true },
    { t: "Queues", icon: <CircleIcon size={15} color="#6b3e1f" weight="fill" /> },
    { t: "Files", icon: <FolderSimpleIcon size={15} color="#3a78c8" weight="fill" /> },
    { t: "Log", icon: <NotepadIcon size={15} color="#555" /> },
    { t: "RADIUS", icon: <UserIcon size={15} color="#555" weight="fill" /> },
    { t: "Tools", icon: <WrenchIcon size={15} color="#c0392b" weight="fill" />, sub: true },
    { t: "New Terminal", icon: <MonitorIcon size={15} color="#222" weight="fill" /> },
    { t: "Dot1X", icon: <BroadcastIcon size={15} color="#c0392b" weight="bold" /> },
    { t: "Dude", icon: <CircleIcon size={15} color="#d0312d" weight="fill" />, sub: true },
    { t: "More", icon: null, sub: true },
]

export const ROS_BANNER = [
    "  MMM      MMM       KKK                          TTTTTTTTTTT      KKK",
    "  MMMM    MMMM       KKK                          TTTTTTTTTTT      KKK",
    "  MMM MMMM MMM  III  KKK  KKK  RRRRRR     OOOOOO      TTT     III  KKK  KKK",
    "  MMM  MM  MMM  III  KKKKK     RRR  RRR  OOO  OOO     TTT     III  KKKKK",
    "  MMM      MMM  III  KKK KKK   RRRRRR    OOO  OOO     TTT     III  KKK KKK",
    "  MMM      MMM  III  KKK  KKK  RRR  RRR   OOOOOO      TTT     III  KKK  KKK",
]

/** A terminal line: plain text, or the prompt followed by a command. */
export type TermLine = string | { prompt: true; cmd?: string; cursor?: boolean } | { text: string; color: string }

const WB_HELP = [
    "[?]             Gives the list of available commands",
    "command [?]     Gives help on the command and list of arguments",
    "",
    "[Tab]           Completes the command/word. If the input is ambiguous,",
    "                a second [Tab] gives possible options",
    "",
    "/               Move up to base level",
    "..              Move up one level",
    "/command        Use command at the base level",
]

/** The default WinBox 6.45.9 terminal text (banner, help), ending at the prompt. */
export const WINBOX_TERM_LINES: TermLine[] = [...ROS_BANNER, "", "  MikroTik RouterOS 6.45.9 (c) 1999-2020       http://www.mikrotik.com/", "", ...WB_HELP]

export const WinboxTerminal = ({ lines = WINBOX_TERM_LINES, terminal = true, cursor = true, typed = "" }: { lines?: TermLine[]; terminal?: boolean; cursor?: boolean; typed?: string }) => {
    const rows = 24
    const all: TermLine[] = [...lines, { prompt: true, cmd: typed, cursor }]
    const shown = all.slice(-rows)
    const pad = rows - shown.length
    return (
        <div style={{ position: "relative", width: 761, height: 499, background: "#fff", fontFamily: WB_FONT, fontSize: 12, color: "#000", overflow: "hidden" }}>
            <WinCaption w={761} h={31} title="admin@00:15:5D:12:08:00 (MikroTik) - WinBox (64bit) v6.45.9 on CHR (x86_64)" iconY={8} />
            <T x={8} y={32} h={18}>Session</T>
            <T x={61} y={32} h={18}>Settings</T>
            <T x={117} y={32} h={18}>Dashboard</T>
            <B x={0} y={51} w={761} h={31} style={{ background: WB_FACE, borderTop: "1px solid #dcdcdc", borderBottom: `1px solid ${WB_EDGE}` }} />
            <B x={3} y={56} w={20} h={20} style={WB_BTN}><ArrowUUpLeftIcon size={12} color="#1f4fa0" weight="bold" /></B>
            <B x={28} y={56} w={20} h={20} style={WB_BTN}><ArrowUUpRightIcon size={12} color="#1f4fa0" weight="bold" /></B>
            <B x={58} y={55} w={68} h={22} style={WB_BTN}>Safe Mode</B>
            <T x={141} y={57} h={18}>Session:</T>
            <B x={182} y={57} w={96} h={18} style={{ ...WB_INPUT, background: "#f0f0f0", border: "1px solid #a8a8a8" }}>00:15:5D:12:08:00</B>
            <B x={744} y={59} w={10} h={13} style={{ background: "#2f7d32", border: "1px solid #1d5c20" }} />

            {/* side stripe + menu */}
            <B x={3} y={82} w={19} h={417} style={{ background: "linear-gradient(#22229c, #151579)" }}>
                <div style={{ position: "absolute", left: 0, bottom: 6, width: 19, height: 180, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ transform: "rotate(-90deg)", whiteSpace: "pre", color: "#c8c8e6", fontSize: 16, fontWeight: 600, letterSpacing: 0.3 }}>RouterOS WinBox</span>
                </div>
            </B>
            <B x={22} y={82} w={117} h={417} style={{ background: WB_FACE, borderRight: `1px solid ${WB_EDGE}` }} />
            {MENU.map((m, i) => (
                <B key={m.t} x={22} y={82 + i * 20} w={117} h={20} style={{ borderBottom: "1px solid #fff" }}>
                    <B x={4} y={2} w={16} h={16} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>{m.icon}</B>
                    <T x={25} y={0} h={19}>{m.t}</T>
                    {m.sub && <T x={100} y={0} h={19} style={{ color: "#777", fontSize: 9 }}>▶</T>}
                </B>
            ))}

            {/* desktop */}
            <B x={140} y={82} w={621} h={417} style={{ background: "#ababab" }} />
            {terminal && (
                <B x={149} y={93} w={598} h={387} style={{ background: "#fff", border: "1px solid #6b6b6b" }}>
                    <B x={0} y={0} w={596} h={22} style={{ background: "linear-gradient(#4f7fd0, #3a68b8)" }}>
                        <T x={6} y={0} h={22} style={{ color: "#fff" }}>Terminal</T>
                        <B x={564} y={4} w={13} h={13} style={{ border: "1px solid #fff", background: "#e8e8e8" }}>
                            <B x={2} y={2} w={7} h={7} style={{ border: "1px solid #333" }} />
                        </B>
                        <B x={580} y={4} w={13} h={13} style={{ border: "1px solid #fff", background: "#e8e8e8", fontSize: 10, lineHeight: "11px", textAlign: "center", fontWeight: 700 }}>✕</B>
                    </B>
                    {/* text area */}
                    <div style={{ position: "absolute", left: 2, top: 23, width: 576, height: 362, fontFamily: WB_MONO, fontSize: 11.67, lineHeight: "15px", overflow: "hidden" }}>
                        <div style={{ height: pad * 15 }} />
                        {shown.map((l, i) => <TermRow key={i} line={l} host="MikroTik" mono />)}
                    </div>
                    {/* scrollbar */}
                    <B x={578} y={23} w={17} h={362} style={{ background: "#f0f0f0", borderLeft: "1px solid #e0e0e0" }}>
                        <T x={0} y={0} w={17} h={15} align="center" style={{ fontSize: 8 }}>▲</T>
                        <B x={2} y={17} w={13} h={52} style={{ background: "#c1c1c1" }} />
                        <T x={0} y={346} w={17} h={15} align="center" style={{ fontSize: 8 }}>▼</T>
                    </B>
                </B>
            )}
        </div>
    )
}

/** One terminal row. WinBox and WebFig colour the prompt the same way. */
const TermRow = ({ line, host, mono, commandColor }: { line: TermLine; host: string; mono?: boolean; commandColor?: (cmd: string) => ReactNode }) => {
    if (typeof line === "string") return <div style={{ whiteSpace: "pre", minHeight: "1lh" }}>{line}</div>
    if ("text" in line) return <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", color: line.color }}>{line.text}</div>
    return (
        <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
            [<span style={{ color: "#2a9a9a" }}>admin</span>@<span style={{ color: "#2c9a2c" }}>{host}</span>] &gt; {line.cmd ? (commandColor ? commandColor(line.cmd) : line.cmd) : ""}
            {line.cursor && <span className="blink" style={{ display: "inline-block", width: mono ? 7 : 7.2, height: 13, verticalAlign: "-2px", background: "#ff80c0" }} />}
        </div>
    )
}

/* ------------------------------------------------------------------ */
/* WebFig (RouterOS 7)                                                 */
/* ------------------------------------------------------------------ */

const WF_FONT = 'Inter, "Segoe UI", Roboto, system-ui, sans-serif'
// 0.6em-wide monospace everywhere (7.2px at 12px, like WebFig's DejaVu Sans Mono).
const WF_MONO = '"DejaVu Sans Mono", Menlo, "Courier New", monospace'
const WF_BG = "#e5e6e6"
const WF_TEAL = "#295455"

const Logo = ({ x, y }: { x: number; y: number }) => (
    <B x={x} y={y} w={184} h={32} style={{ display: "flex", alignItems: "center", gap: 9 }}>
        <svg viewBox="0 0 30 32" width={30} height={32}>
            <path d="M15 1 L28 8.5 V23.5 L15 31 L2 23.5 V8.5 Z" fill="#111" />
            <path d="M8.5 21 V12 L15 16 L21.5 12 V21" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinejoin="round" />
        </svg>
        <span style={{ fontFamily: WF_FONT, fontWeight: 800, fontSize: 22, letterSpacing: 3.2, color: "#111", textTransform: "lowercase" }}>mikrotik</span>
    </B>
)

export const WEBFIG_LOGIN = { w: 899, h: 598 }
/** Layout of the WebFig login replica at width w (centred column). */
export const webfigLoginLayout = (w: number, h: number) => {
    const cx = w / 2
    const cardW = Math.min(328, w - 24)
    const card = { x: cx - cardW / 2 + 0.5, y: h / 2 - 87, w: cardW, h: 161 }
    const fieldX = card.x + Math.min(110, cardW * 0.335)
    const fieldW = card.x + cardW - 30 - fieldX
    return {
        card,
        login: { x: fieldX, y: card.y + 31, w: fieldW, h: 28 },
        password: { x: fieldX, y: card.y + 67, w: fieldW, h: 28 },
        button: { x: fieldX, y: card.y + 103, w: 108, h: 28 },
    }
}

export const WebfigLogin = ({ w = 899, h = 598, login = "admin", password = "" }: { w?: number; h?: number; login?: string; password?: string }) => {
    const L = webfigLoginLayout(w, h)
    const tiles = [
        { t: "Apps", icon: <AppWindowIcon size={30} color="#3f8f80" /> },
        { t: "Graphs", icon: <ChartLineUpIcon size={30} color="#3f8f80" /> },
        { t: "License", icon: <FileTextIcon size={30} color="#3f8f80" /> },
        { t: "Help", icon: <LifebuoyIcon size={30} color="#3f8f80" /> },
    ]
    const tileStart = w / 2 - (4 * 64 + 3 * 18) / 2
    return (
        <div style={{ position: "relative", width: w, height: h, background: WF_BG, fontFamily: WF_FONT, fontSize: 13, color: "#1c1c1c", overflow: "hidden" }}>
            <Logo x={w / 2 - 92} y={L.card.y - 70} />
            <B x={L.card.x} y={L.card.y} w={L.card.w} h={L.card.h} style={{ background: "#f0f0f0", borderRadius: 4 }} />
            <T x={L.card.x} y={L.login.y} w={L.login.x - L.card.x - 12} h={28} align="right">Login</T>
            <T x={L.card.x} y={L.password.y} w={L.password.x - L.card.x - 12} h={28} align="right">Password</T>
            <B x={L.login.x} y={L.login.y} w={L.login.w} h={28} style={{ background: "#fff", borderRadius: 5, display: "flex", alignItems: "center", paddingLeft: 8 }}>{login}</B>
            <B x={L.password.x} y={L.password.y} w={L.password.w} h={28} style={{ background: "#fff", borderRadius: 5, display: "flex", alignItems: "center", paddingLeft: 8, letterSpacing: 1 }}>{password}</B>
            <B x={L.button.x} y={L.button.y} w={108} h={28} style={{ background: WF_TEAL, borderRadius: 5, color: "#fff", fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>Login</B>
            {tiles.map((t, i) => (
                <B key={t.t} x={tileStart + i * 82} y={L.card.y + 197} w={64} h={100}>
                    <B x={0} y={0} w={64} h={64} style={{ background: "#f0f0f0", borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center" }}>{t.icon}</B>
                    <T x={-10} y={73} w={84} h={18} align="center">{t.t}</T>
                </B>
            ))}
            <T x={0} y={L.card.y + 323} w={w} h={18} align="center" style={{ color: "#444" }}>© MikroTik</T>
        </div>
    )
}

export const WEBFIG_TERMINAL = { w: 1293, h: 824 }
/** Layout of the WebFig top bar at width w (compact = phone width). */
export const webfigBarLayout = (w: number, compact: boolean) => {
    const groupW = 293
    const menu = { x: w - 30, y: 7, w: 26, h: 28 }
    const group = { x: menu.x - 4 - groupW, y: 5, w: groupW, h: 32 }
    return {
        menu,
        group,
        quickSet: { x: group.x + 4, y: 9, w: 92, h: 24 },
        advanced: { x: group.x + 99, y: 9, w: 92, h: 24 },
        terminal: { x: group.x + 196, y: 9, w: 93, h: 24 },
        panel: { x: 5, y: compact ? 46 : 54, w: w - 13, h: 0 },
    }
}

/** WebFig syntax colours: path words teal, the final command purple. */
const webfigCmd = (cmd: string) => {
    const m = cmd.match(/^(\/\S+(?:\s+[a-z-]+)*?)\s+(print|update|add|set|remove|import|fetch)\b(.*)$/)
    if (!m) return <span style={{ color: "#1f9a9a" }}>{cmd}</span>
    return (
        <>
            <span style={{ color: "#1f9a9a" }}>{m[1]} </span>
            <span style={{ color: "#a0209f" }}>{m[2]}</span>
            {m[3]}
        </>
    )
}

export const webfigTermLines = (): TermLine[] => [...ROS_BANNER, "", "  MikroTik RouterOS 7.23.1 (c) 1999-2026       https://www.mikrotik.com/", "", "", "Press F1 for help", "", ""]

export const WebfigTerminal = ({
    w = 1293, h = 824, compact = false, active = "Terminal", lines = webfigTermLines(), cursor = true, typed = "",
}: { w?: number; h?: number; compact?: boolean; active?: "Terminal" | "Quick Set"; lines?: TermLine[]; cursor?: boolean; typed?: string }) => {
    const L = webfigBarLayout(w, compact)
    const panelH = h - L.panel.y - (compact ? 6 : 20)
    const btn = (b: { x: number; y: number; w: number; h: number }, label: string, icon: ReactNode, on: boolean) => (
        <B x={b.x} y={b.y} w={b.w} h={b.h} style={{ background: on ? "#fff" : "transparent", borderRadius: 5, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontWeight: 600, boxShadow: on ? "0 1px 2px rgba(0,0,0,.12)" : undefined }}>
            {icon}{label}
        </B>
    )
    return (
        <div style={{ position: "relative", width: w, height: h, background: WF_BG, fontFamily: WF_FONT, fontSize: 13, color: "#1c1c1c", overflow: "hidden" }}>
            {!compact && (
                <>
                    <B x={5} y={7} w={668} h={28} style={{ background: "#cfd2d2", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16 }}>MikroTik</B>
                    <T x={679} y={6} h={15} style={{ fontSize: 12 }}>Tx: 0 bps</T>
                    <T x={679} y={20} h={15} style={{ fontSize: 12 }}>Rx: 0 bps</T>
                    {[793, 825].map((x, i) => (
                        <B key={x} x={x} y={7} w={28} h={28} style={{ border: "1px solid #cfd2d2", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                            {i ? <ArrowUUpRightIcon size={14} color="#888" /> : <ArrowUUpLeftIcon size={14} color="#888" />}
                        </B>
                    ))}
                    <B x={865} y={14} w={24} h={14} style={{ background: "#fff", borderRadius: 7 }}><B x={2} y={2} w={10} h={10} style={{ background: "#c9cccc", borderRadius: 5 }} /></B>
                    <T x={896} y={13} h={16} style={{ fontWeight: 600 }}>Safe Mode</T>
                </>
            )}
            {compact && <B x={8} y={10} w={60} h={24} style={{ display: "flex", alignItems: "center" }}><svg viewBox="0 0 30 32" width={20} height={22}><path d="M15 1 L28 8.5 V23.5 L15 31 L2 23.5 V8.5 Z" fill="#111" /><path d="M8.5 21 V12 L15 16 L21.5 12 V21" fill="none" stroke="#fff" strokeWidth={2.6} /></svg></B>}
            <B x={L.group.x} y={L.group.y} w={L.group.w} h={L.group.h} style={{ background: "#cfd2d2", borderRadius: 7 }} />
            {btn(L.quickSet, "Quick Set", <MagicWandIcon size={17} color="#145656" />, active === "Quick Set")}
            {btn(L.advanced, "Advanced", <SlidersIcon size={17} color="#145656" />, false)}
            {btn(L.terminal, "Terminal", <TerminalWindowIcon size={17} color="#145656" />, active === "Terminal")}
            <B x={L.menu.x} y={L.menu.y} w={L.menu.w} h={L.menu.h} style={{ border: "1px solid #cfd2d2", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <DotsThreeVerticalIcon size={16} weight="bold" color="#155757" />
            </B>

            <B x={L.panel.x} y={L.panel.y} w={L.panel.w} h={panelH} style={{ background: "#fff", borderRadius: 6, overflow: "hidden" }}>
                {active === "Terminal" ? (
                    <div style={{ position: "absolute", left: 13, right: 13, bottom: 8, fontFamily: WF_MONO, fontSize: 12, lineHeight: "15.6px", color: "#111" }}>
                        {[...lines, { prompt: true as const, cmd: typed, cursor }].map((l, i) => <TermRow key={i} line={l} host="MikroTik" commandColor={webfigCmd} />)}
                    </div>
                ) : (
                    <div style={{ padding: 18, display: "grid", gap: 12 }}>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>Quick Set</div>
                        {["Mode", "Address Acquisition", "IP Address", "Netmask", "Gateway"].map(n => (
                            <div key={n} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <span style={{ width: compact ? 120 : 160, textAlign: "right", color: "#555" }}>{n}</span>
                                <span style={{ flex: 1, height: 26, borderRadius: 5, background: "#f0f1f1" }} />
                            </div>
                        ))}
                    </div>
                )}
            </B>
            {!compact && <T x={0} y={h - 19} w={w - 17} h={18} align="right" style={{ fontSize: 12, color: "#666" }}>Press Shift + Tab to leave the terminal</T>}
        </div>
    )
}
