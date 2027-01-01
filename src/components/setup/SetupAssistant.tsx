import { ReactNode, useEffect, useRef, useState } from "react"
import {
    ArrowCounterClockwiseIcon, ArrowSquareOutIcon, CheckCircleIcon, CopyIcon, DeviceMobileIcon, LaptopIcon, PlayCircleIcon,
    SpinnerGapIcon, WarningIcon, WifiSlashIcon,
} from "@phosphor-icons/react"
import { Device, ResetClip, WebfigSessionClip, WinboxSessionClip, WiringClip } from "./scenes"
import { ROUTER_URL, RouterWatch, copyNow, useRouterWatch } from "./routerProbe"

/**
 * Router setup as a conversation: Amani (a scripted guide, not a live
 * person) asks how the user is setting up, then walks them through it one
 * message at a time, each with a short clip of exactly what to do.
 *
 * What can be automated is: the network check (the browser probes the
 * router's address), copying a command and opening the router's page in
 * one tap, noticing the restart after the reset press, and noticing the
 * router connect to NonyFi. Signing in to the router and pasting into its
 * terminal can't be done from this page (the router accepts no requests
 * from other sites), so the clips show exactly how.
 */

type Tool = "webfig" | "winbox"
interface Ctx {
    device: Device
    tool: Tool
}

type NodeId =
    | "start" | "computer-tool" | "wiring" | "wiring-fix"
    | "mode" | "open-fail" | "winbox-fail" | "pw-fail" | "v6" | "mode-other"
    | "reset" | "connect" | "connect-fail"

interface Choice {
    label: string
    icon?: ReactNode
    to?: NodeId
    set?: Partial<Ctx>
    /** Leave the assistant (experienced users). */
    close?: boolean
    primary?: boolean
}

interface ClipSpec {
    title: string
    el: ReactNode
}

interface Cmds {
    modeCmd: string
    connectCmd: string
}

interface Node {
    say: (c: Ctx) => ReactNode[]
    clip?: (c: Ctx, k: Cmds) => ClipSpec
    command?: "mode" | "connect"
    /** Moves on by itself when the router is reachable, or has restarted. */
    auto?: { kind: "online" | "restart"; to: NodeId; note: string }
    choices: (c: Ctx) => Choice[]
}

/** Placeholders in a node's messages. */
const COPY = "@copy" // one button: copy the command (and open the router's page)
const OPEN = "@open" // a link to the router's page
const REACH = "@reach" // live result of the automatic check
const STATUS = "@status" // live setup progress

const MODE_REPLY = ["update: please activate by turning power off or pressing reset or mode button in 5m00s"]
const CONNECT_REPLY = ["status: finished"]

const Tap = (c: Ctx) => (c.device === "phone" ? "Tap" : "Click")

const session = (c: Ctx, cmd: string, reply: string[], notice?: boolean): ClipSpec =>
    c.tool === "winbox"
        ? { title: "Sign in and paste in WinBox", el: <WinboxSessionClip cmd={cmd} reply={reply} notice={notice} /> }
        : { title: "Sign in and paste on the router's page", el: <WebfigSessionClip device={c.device} cmd={cmd} reply={reply} notice={notice} /> }

const howToPaste = (c: Ctx) =>
    c.tool === "winbox" ? (
        <>Open WinBox (get it from{" "}<a className="text-primary underline" href="https://mikrotik.com/download" target="_blank" rel="noreferrer">mikrotik.com/download</a>). On <b>Neighbors</b>, click your router, log in as <b>admin</b> with the password on the router's sticker, click <b>Connect</b>, then <b>New Terminal</b>. Right-click inside it, choose <b>Paste</b> and press <b>Enter</b>.</>
    ) : c.device === "phone" ? (
        <>On the router's page, log in as <b>admin</b> with the password on the router's sticker. Tap <b>Terminal</b> at the top, tap inside it, press and hold, tap <b>Paste</b>, then tap <b>Enter</b> on the keyboard.</>
    ) : (
        <>On the router's page, log in as <b>admin</b> with the password on the router's sticker. Click <b>Terminal</b> at the top, click inside it, press <b>Ctrl+V</b> and then <b>Enter</b>.</>
    )

const NODES: Record<NodeId, Node> = {
    start: {
        say: () => [
            <>Hi, I'm Amani 👋 I'll walk you through connecting your MikroTik to NonyFi. It takes about 5 minutes, and I'll do the checking for you along the way.</>,
            <>What are you setting it up from?</>,
        ],
        choices: () => [
            { label: "My phone", icon: <DeviceMobileIcon size={18} weight="duotone" />, to: "wiring", set: { device: "phone", tool: "webfig" }, primary: true },
            { label: "A computer", icon: <LaptopIcon size={18} weight="duotone" />, to: "computer-tool", set: { device: "computer" }, primary: true },
            { label: "I've done this before, just the commands", close: true },
        ],
    },
    "computer-tool": {
        say: () => [<>Great. You can use <b>WinBox</b> (MikroTik's app for Windows) or <b>WebFig</b>, the router's page in your browser. Both work. Which one?</>],
        choices: () => [
            { label: "WebFig in my browser", to: "wiring", set: { tool: "webfig" }, primary: true },
            { label: "WinBox", to: "wiring", set: { tool: "winbox" } },
        ],
    },
    wiring: {
        clip: c => ({ title: "How to wire it", el: <WiringClip device={c.device} /> }),
        say: c => [
            <>First, the cables. The internet cable from your Savannah router goes into <b>port 1</b> of the MikroTik.</>,
            c.device === "phone" ? (
                <>Your access point goes into <b>port 2</b>, and your phone joins the access point's WiFi. Don't use the <b>last port</b>: after setup it's kept for managing the router, so customers there see no login page.</>
            ) : (
                <>Your computer plugs into <b>port 2, 3, 4 or 5</b>, or joins the MikroTik's own WiFi.</>
            ),
            REACH,
        ],
        auto: { kind: "online", to: "mode", note: "✓ On the router's network (checked automatically)" },
        choices: c => [
            { label: "It's wired like that", to: "mode", primary: true },
            ...(c.device === "phone" ? [{ label: "The access point is on the Savannah router", to: "wiring-fix" as NodeId }] : []),
            { label: "Not sure", to: "wiring-fix" },
        ],
    },
    "wiring-fix": {
        clip: c => ({ title: "How to wire it", el: <WiringClip device={c.device} /> }),
        say: c => [
            c.device === "phone" ? (
                <>No problem. Move the access point's cable from the Savannah router to <b>port 2</b> on the MikroTik. Only port 1 connects to the Savannah router.</>
            ) : (
                <>Plug your computer's cable into <b>port 2</b> on the MikroTik. Only port 1 connects to the Savannah router.</>
            ),
            <>Why: a new MikroTik only lets you open its settings from ports 2–5 and its own WiFi. From the internet side it's blocked, for safety.</>,
            REACH,
        ],
        auto: { kind: "online", to: "mode", note: "✓ On the router's network (checked automatically)" },
        choices: () => [{ label: "Done", to: "mode", primary: true }],
    },
    mode: {
        clip: (c, k) => session(c, k.modeCmd, MODE_REPLY, true),
        command: "mode",
        say: c => [
            c.tool === "winbox"
                ? <>Step 1 of 2: turn on advanced mode. Tap the button to copy the command.</>
                : <>Step 1 of 2: turn on advanced mode. {Tap(c)} the button: it copies the command and opens your router's page.</>,
            COPY,
            howToPaste(c),
            <>The router should reply: <i>"please activate by turning power off or pressing reset…"</i></>,
        ],
        choices: c => [
            { label: "It says that", to: "reset", primary: true },
            { label: `It says "bad command name"`, to: "v6" },
            c.tool === "winbox" ? { label: "My router isn't listed", to: "winbox-fail" } : { label: "The page won't open", to: "open-fail" },
            { label: "The password doesn't work", to: "pw-fail" },
            { label: "Something else", to: "mode-other" },
        ],
    },
    "open-fail": {
        say: c => [
            <>Let's check a few things:</>,
            <ul className="list-disc space-y-1 pl-4">
                <li>Your {c.device} is on the WiFi or cable that goes <b>through the MikroTik</b>, not the Savannah WiFi.</li>
                <li>The address is exactly <b>http://192.168.88.1</b> (http, not https).</li>
                {c.device === "phone" && <li>Turn off mobile data for a moment so the phone uses the WiFi.</li>}
                <li>Wait a minute after plugging in cables: the router takes time to start.</li>
            </ul>,
            OPEN,
            <>Still nothing? The router may not have its default settings. WinBox on a Windows computer finds it anyway.</>,
        ],
        choices: () => [
            { label: "It opened now", to: "mode", primary: true },
            { label: "Use WinBox on a computer", to: "mode", set: { device: "computer", tool: "winbox" } },
        ],
    },
    "winbox-fail": {
        say: () => [
            <>Check your computer is plugged into port 2–5 (or on the MikroTik's WiFi), then click <b>Refresh</b> on the Neighbors tab.</>,
            <>If Windows asks whether to allow WinBox through the firewall, allow it.</>,
            <>Still not there? Type <b>192.168.88.1</b> in <b>Connect To</b> and click Connect.</>,
        ],
        choices: () => [{ label: "I'm connected", to: "mode", primary: true }],
    },
    "pw-fail": {
        say: () => [
            <>Try <b>admin</b> with an <b>empty</b> password, then with the password on the sticker. It's case-sensitive. Some stickers list the WiFi password too; use the one marked for the router or admin.</>,
            <>If someone set the router up before, ask them for the password. Or reset it to factory settings: hold the reset button while plugging in the power, and let go when the light starts flashing (about 5 seconds). This erases its settings.</>,
        ],
        choices: () => [{ label: "I'm in", to: "mode", primary: true }],
    },
    v6: {
        say: () => [
            <>Your router runs RouterOS v6. NonyFi needs v7, so let's update it first (about 5 minutes; the router needs internet).</>,
            <>Open <b>System → Packages</b>, choose the <b>upgrade</b> channel, click <b>Check For Updates</b>, then <b>Download&amp;Install</b>. If it only offers a 6.x version, install that first and repeat.</>,
            <>The router restarts on its own. Then we'll send the command again.</>,
        ],
        choices: () => [{ label: "It's updated", to: "mode", primary: true }],
    },
    "mode-other": {
        say: () => [
            <>If it printed nothing, the router is probably in advanced mode already. That's fine: skip ahead.</>,
            <>If it showed an error, copy the command again and paste it once more.</>,
        ],
        choices: () => [{ label: "Skip ahead", to: "connect", primary: true }, { label: "Try again", to: "mode" }],
    },
    reset: {
        clip: () => ({ title: "Press reset once", el: <ResetClip /> }),
        say: () => [
            <>Now confirm it on the router, within 5 minutes: press the <b>reset</b> button <b>once, quickly</b> (a pen or pin works). Or unplug the power, wait 5 seconds and plug it back in.</>,
            <span className="flex gap-2 text-orange-700 dark:text-orange-400"><WarningIcon size={16} weight="fill" className="mt-0.5 shrink-0" />Don't hold it down: 5 seconds or more erases the router's settings.</span>,
            REACH,
        ],
        auto: { kind: "restart", to: "connect", note: "✓ The router restarted (detected automatically)" },
        choices: () => [{ label: "It restarted", to: "connect", primary: true }],
    },
    connect: {
        clip: (c, k) => session(c, k.connectCmd, CONNECT_REPLY),
        command: "connect",
        say: c => [
            <>Last step: connect it to NonyFi. {c.tool === "winbox" ? "Tap the button to copy the connection command." : `${Tap(c)} the button again: it copies the connection command and opens the router's page.`}</>,
            COPY,
            <>Then sign in and paste it, just like before.</>,
            <>I'm watching for your router. Each stage ticks off here as it happens, usually within two minutes.</>,
            STATUS,
        ],
        choices: () => [{ label: "It shows an error", to: "connect-fail" }],
    },
    "connect-fail": {
        say: () => [
            <>The router needs internet for this. In the terminal, type <b>/ping 8.8.8.8</b> and press Enter. If replies come back, the internet works (press Ctrl+C to stop it).</>,
            <>No replies? Check the Savannah router's cable is in <b>port 1</b> and the Savannah router itself has internet.</>,
            <>Then send the command again.</>,
        ],
        choices: () => [{ label: "Try again", to: "connect", primary: true }],
    },
}

/** Live result of the automatic check, in plain words. */
const ReachNote = ({ kind, w, device }: { kind: "online" | "restart"; w: RouterWatch; device: Device }) => {
    const row = (icon: ReactNode, text: ReactNode, tone = "text-text/85") => (
        <div className={`flex w-fit max-w-full items-start gap-2 rounded-2xl border border-text/10 px-3.5 py-2.5 text-sm ${tone}`}>
            <span className="mt-0.5 shrink-0">{icon}</span>
            <span>{text}</span>
        </div>
    )
    const spin = <SpinnerGapIcon size={16} className="animate-spin text-primary" />
    if (w.support === null) return row(spin, "Checking your connection to the router…")
    if (w.support === "unsupported") {
        return row(<WifiSlashIcon size={16} />, kind === "online"
            ? "Your browser can't check this by itself, so just tell me when it's wired like this."
            : "Tell me when the router's lights are back on.")
    }
    if (w.support === "denied") {
        return row(<WifiSlashIcon size={16} />, "This site isn't allowed to check your local network, so I can't check for you. You can allow it in the site settings, or just carry on.")
    }
    if (kind === "online") {
        if (w.up === true) return row(<CheckCircleIcon size={16} weight="fill" className="text-primary" />, <>Your {device} can reach the router.</>, "text-primary")
        if (w.up === null && w.support === "prompt") return row(spin, <>Your browser will ask to let NonyFi <b>access devices on your local network</b>. Tap <b>Allow</b> so I can check for you.</>)
        if (w.up === null) return row(spin, "Checking your connection to the router…")
        return row(spin, <>I can't reach the router from your {device} yet. I'm checking every few seconds, so I'll move on as soon as it's connected.</>)
    }
    if (w.cameBack) return row(<CheckCircleIcon size={16} weight="fill" className="text-primary" />, "It's back on.", "text-primary")
    if (w.wentDown) return row(spin, "The router is restarting… (about a minute)")
    if (w.up === true) return row(spin, "The router is on. I'll notice when it restarts.")
    if (w.up === null) return row(spin, "Checking the router…")
    return row(<WifiSlashIcon size={16} />, "I can't see the router from here. Tell me when its lights are back on.")
}

/** One button: copies the command and, for WebFig, opens the router's page in a new tab. */
const CopyOpen = ({ cmd, label, open, renderCommand }: { cmd: string; label: string; open: boolean; renderCommand: (label: string, value: string) => ReactNode }) => {
    const [copied, setCopied] = useState(false)
    const [show, setShow] = useState(false)
    const go = () => {
        copyNow(cmd)
        if (open) window.open(`${ROUTER_URL}/`, "_blank", "noopener")
        setCopied(true)
    }
    return (
        <div className="flex flex-col gap-1.5">
            <button
                type="button"
                onClick={go}
                disabled={!cmd}
                className="flex h-12 w-fit items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-paper shadow-sm disabled:opacity-60"
            >
                {copied ? <CheckCircleIcon size={18} weight="fill" /> : <CopyIcon size={18} />}
                {copied ? (open ? "Copied, opening the router's page" : "Copied") : open ? "Copy command & open router" : "Copy command"}
                {open && <ArrowSquareOutIcon size={16} />}
            </button>
            <p className="text-xs text-text/75">
                {copied ? "Now paste it in the router's terminal. " : ""}
                <button type="button" onClick={() => setShow(s => !s)} className="underline">{show ? "Hide the command" : "Show the command"}</button>
            </p>
            {show && <div className="rounded-2xl bg-text/[0.03] p-2.5">{renderCommand(label, cmd)}</div>}
        </div>
    )
}

/** Amani's picture: an illustrated face with a headset. */
const Avatar = ({ size = 32 }: { size?: number }) => (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
            <circle cx={20} cy={20} r={20} fill="#d9f2ec" />
            <clipPath id="amani-clip"><circle cx={20} cy={20} r={20} /></clipPath>
            <g clipPath="url(#amani-clip)">
                <path d="M5 41c1-8 7-12.5 15-12.5S34 33 35 41z" fill="#1e8c78" />
                <rect x={17} y={23} width={6} height={6} fill="#7a4b31" />
                <circle cx={20} cy={17.5} r={8} fill="#8a5a3c" />
                <path d="M11.6 17c-.3-6.4 3.6-10 8.4-10s8.7 3.6 8.4 10c-1.4-3.4-4.6-5.2-8.4-5.2S13 13.6 11.6 17z" fill="#2b1d16" />
                <circle cx={17} cy={18} r={0.95} fill="#2b1d16" />
                <circle cx={23} cy={18} r={0.95} fill="#2b1d16" />
                <path d="M17.3 21q2.7 2 5.4 0" stroke="#2b1d16" strokeWidth={1} fill="none" strokeLinecap="round" />
                <path d="M10.8 18a9.2 9.2 0 0 1 18.4 0" stroke="#2b313a" strokeWidth={1.4} fill="none" />
                <rect x={9.4} y={16.2} width={2.8} height={5} rx={1.3} fill="#2b313a" />
                <rect x={27.8} y={16.2} width={2.8} height={5} rx={1.3} fill="#2b313a" />
                <path d="M10.8 21q.8 4.4 5.6 4.6" stroke="#2b313a" strokeWidth={1.1} fill="none" strokeLinecap="round" />
            </g>
        </svg>
        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-paper bg-[#22c55e]" />
    </span>
)

const Typing = () => (
    <div className="flex items-end gap-2">
        <Avatar size={28} />
        <span className="flex gap-1 rounded-2xl rounded-bl-md bg-text/[0.06] px-3.5 py-3" aria-label="Amani is typing">
            {[0, 1, 2].map(i => (
                <span key={i} className="h-1.5 w-1.5 rounded-full bg-text/60" style={{ animation: `typing-dot 1s ${i * 0.15}s infinite` }} />
            ))}
        </span>
    </div>
)

interface Entry {
    id: NodeId
    ctx: Ctx
    /** The user's answer (or the automatic check's note) that ended this entry. */
    answer?: string
    auto?: boolean
}

export interface SetupAssistantProps {
    routerName?: string
    modeCmd: string
    connectCmd: string
    renderCommand: (label: string, value: string) => ReactNode
    /** Live setup progress, shown in the last step. */
    status: ReactNode
    onClose: () => void
}

const SetupAssistant = ({ routerName, modeCmd, connectCmd, renderCommand, status, onClose }: SetupAssistantProps) => {
    const initial: Entry = { id: "start", ctx: { device: "phone", tool: "webfig" } }
    const [entries, setEntries] = useState<Entry[]>([initial])
    // How many entries Amani has "finished typing".
    const [shown, setShown] = useState(1)
    // Clip picked from history; null = the latest one.
    const [picked, setPicked] = useState<number | null>(null)
    const scroller = useRef<HTMLDivElement>(null)
    const cmds: Cmds = { modeCmd, connectCmd }

    const visible = entries.slice(0, shown)
    const last = visible[visible.length - 1]
    const typing = shown < entries.length
    const auto = NODES[last.id].auto
    const watch = useRouterWatch(Boolean(auto) && !typing)

    useEffect(() => {
        if (shown >= entries.length) return
        const t = setTimeout(() => setShown(entries.length), 750)
        return () => clearTimeout(t)
    }, [entries.length, shown])

    useEffect(() => {
        scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" })
    }, [entries.length, shown, watch.up, watch.wentDown])

    const advance = (to: NodeId, answer: string, set?: Partial<Ctx>, isAuto?: boolean) => {
        const ctx = { ...last.ctx, ...set }
        setEntries(es => [...es.slice(0, -1), { ...es[es.length - 1], answer, auto: isAuto }, { id: to, ctx }])
        setPicked(null)
    }

    // Move on by itself once the check passes.
    useEffect(() => {
        if (!auto || typing) return
        const done = auto.kind === "online" ? watch.up === true : watch.cameBack
        if (!done) return
        const t = setTimeout(() => advance(auto.to, auto.note, undefined, true), 1200)
        return () => clearTimeout(t)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [auto, typing, watch.up, watch.cameBack])

    const clipIndex = picked ?? [...visible.keys()].reverse().find(i => NODES[visible[i].id].clip)
    const clipEntry = clipIndex != null ? visible[clipIndex] : undefined
    const clip = clipEntry ? NODES[clipEntry.id].clip?.(clipEntry.ctx, cmds) : undefined

    const choose = (c: Choice) => {
        if (c.close) {
            onClose()
            return
        }
        if (c.to) advance(c.to, c.label, c.set)
    }

    const restart = () => {
        setEntries([initial])
        setShown(1)
        setPicked(null)
    }

    return (
        <div className="grid h-full min-h-0 grid-rows-[minmax(0,48%)_minmax(0,1fr)] gap-2.5 lg:grid-cols-[minmax(0,1fr)_26rem] lg:grid-rows-1 lg:gap-5">
            {/* The clip for the current step (or one picked from the chat). */}
            <div className="min-h-0">
                {clip ? (
                    <div key={`${clipIndex}-${clipEntry?.id}`} className="h-full">{clip.el}</div>
                ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-3 rounded-xl border border-text/10 bg-text/[0.04] p-6 text-center">
                        <Avatar size={72} />
                        <p className="max-w-xs text-sm text-text/85">Each step comes with a short clip showing exactly what to tap or click.</p>
                    </div>
                )}
            </div>

            {/* The conversation */}
            <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-text/10 bg-paper">
                <div className="flex shrink-0 items-center gap-3 border-b border-text/10 px-4 py-3">
                    <Avatar size={38} />
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-tight">Amani</p>
                        <p className="truncate text-xs text-text/75">Setup guide · connecting {routerName ? `"${routerName}"` : "your router"}</p>
                    </div>
                    {entries.length > 1 && (
                        <button type="button" onClick={restart} className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-text/80 hover:bg-text/[0.05]">
                            <ArrowCounterClockwiseIcon size={13} /> Start over
                        </button>
                    )}
                </div>

                <div ref={scroller} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
                    {visible.map((e, i) => {
                        const node = NODES[e.id]
                        const isLast = i === visible.length - 1
                        return (
                            <div key={i} className="flex flex-col gap-2">
                                <div className="flex items-end gap-2">
                                    <Avatar size={28} />
                                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                        {node.say(e.ctx).map((m, k) => {
                                            if (m === COPY) {
                                                if (!node.command || !isLast) return null
                                                const mode = node.command === "mode"
                                                return (
                                                    <CopyOpen
                                                        key={k}
                                                        cmd={mode ? modeCmd : connectCmd}
                                                        label={mode ? "Advanced mode command" : "Connection command"}
                                                        open={e.ctx.tool === "webfig"}
                                                        renderCommand={renderCommand}
                                                    />
                                                )
                                            }
                                            if (m === OPEN) {
                                                return isLast && (
                                                    <a key={k} href={`${ROUTER_URL}/`} target="_blank" rel="noreferrer" className="flex h-11 w-fit items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-paper">
                                                        Try opening 192.168.88.1 <ArrowSquareOutIcon size={15} />
                                                    </a>
                                                )
                                            }
                                            if (m === REACH) return isLast && node.auto ? <ReachNote key={k} kind={node.auto.kind} w={watch} device={e.ctx.device} /> : null
                                            if (m === STATUS) return isLast && <div key={k} className="flex flex-col gap-3 rounded-2xl bg-text/[0.03] p-3">{status}</div>
                                            return <div key={k} className="w-fit max-w-full rounded-2xl rounded-bl-md bg-text/[0.06] px-3.5 py-2.5 text-sm leading-relaxed text-text/90">{m}</div>
                                        })}
                                        {node.clip && (
                                            <button
                                                type="button"
                                                onClick={() => setPicked(i)}
                                                className={`flex w-fit items-center gap-1.5 rounded-full min-h-9 px-3 text-xs ${clipIndex === i ? "bg-primary/10 text-primary" : "text-text/80 hover:bg-text/[0.05]"}`}
                                            >
                                                <PlayCircleIcon size={15} weight="fill" />
                                                {clipIndex === i ? "Playing" : "Watch"}: {node.clip(e.ctx, cmds).title}
                                            </button>
                                        )}
                                    </div>
                                </div>
                                {e.answer && (
                                    <div className={`ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-sm ${e.auto ? "bg-primary/10 text-primary" : "bg-primary text-paper"}`}>{e.answer}</div>
                                )}
                            </div>
                        )
                    })}
                    {typing && <Typing />}
                </div>

                {!typing && (
                    <div className="flex shrink-0 flex-wrap gap-2 border-t border-text/10 px-4 py-3">
                        {NODES[last.id].choices(last.ctx).map(c => (
                            <button
                                key={c.label}
                                type="button"
                                onClick={() => choose(c)}
                                className={`flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors ${
                                    c.primary ? "bg-primary text-paper" : "bg-text/[0.06] text-text/90 hover:bg-text/[0.1]"
                                }`}
                            >
                                {c.icon}
                                {c.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}

export default SetupAssistant
