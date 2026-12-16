import { ReactNode, useState } from "react"
import { ArrowLeftIcon, ArrowRightIcon, CursorClickIcon, WarningIcon } from "@phosphor-icons/react"

/**
 * Step-by-step WinBox walkthrough for connecting a new MikroTik: what to
 * open, what to click and what to paste, one screen at a time.
 *
 * Pictures are real WinBox screenshots (public/onboarding, see CREDITS.md
 * there). They are shown unmodified; the highlights are drawn on top, at
 * positions given in % of the image so they scale with it.
 */

/** A highlight on a screenshot: box in % of the image, with a label. */
interface Mark {
    left: number
    top: number
    width: number
    height: number
    label: string
    /** Where the label sits relative to the box. */
    at?: "above" | "below" | "right"
}

interface Shot {
    src: string
    alt: string
    /** Intrinsic size, so the box keeps its shape while loading. */
    w: number
    h: number
    credit: ReactNode
    marks: Mark[]
}

const LOGIN_CREDIT = (
    <>
        Screenshot:{" "}
        <a href="https://commons.wikimedia.org/wiki/File:Tampilan_Login_Winbox.png" target="_blank" rel="noreferrer" className="underline">Maxnaki123424245</a>,{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY-SA 4.0</a>, via Wikimedia Commons
    </>
)
const TERMINAL_CREDIT = (
    <>
        Screenshot:{" "}
        <a href="https://commons.wikimedia.org/wiki/File:Winbox_displaying_RouterOS_shell.png" target="_blank" rel="noreferrer" className="underline">MikroTik</a>, GPL v2, via Wikimedia Commons
    </>
)

const terminalShot = (marks: Mark[]): Shot => ({
    src: "/onboarding/winbox-terminal.png", alt: "WinBox with the New Terminal window open", w: 761, h: 499, credit: TERMINAL_CREDIT, marks,
})

const PASTE_HERE: Mark = { left: 19.8, top: 91.8, width: 76.5, height: 4.2, label: "Right-click → Paste here, then Enter", at: "above" }

const Picture = ({ shot }: { shot: Shot }) => (
    <figure className="flex flex-col gap-1.5">
        <div className="relative w-full overflow-hidden rounded-lg border border-black/10 bg-white" style={{ aspectRatio: `${shot.w} / ${shot.h}` }}>
            <img key={shot.src} src={shot.src} loading="eager" decoding="sync" alt={shot.alt} className="absolute inset-0 h-full w-full select-none" draggable={false} />
            {shot.marks.map((m, k) => (
                <div key={k} className="pointer-events-none absolute" style={{ left: `${m.left}%`, top: `${m.top}%`, width: `${m.width}%`, height: `${m.height}%` }}>
                    <span className="absolute -inset-1 rounded-md ring-[3px] ring-primary animate-pulse" />
                    <span
                        className={`absolute z-10 flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-[11px] font-medium text-white shadow-lg whitespace-nowrap ${
                            m.at === "above" ? "bottom-full mb-2 left-0" : m.at === "right" ? "left-full ml-3 top-1/2 -translate-y-1/2" : "top-full mt-2 left-0"
                        }`}
                    >
                        <CursorClickIcon size={13} weight="fill" />
                        {m.label}
                    </span>
                </div>
            ))}
        </div>
        <figcaption className="text-[10px] text-text/35">{shot.credit}</figcaption>
    </figure>
)

/** The router seen from the back, reset button highlighted (no photo of this step is published). */
const ResetPicture = () => (
    <div className="w-full rounded-lg border border-black/10 bg-[#f4f5f7] p-5 text-[#1f2937] select-none" aria-hidden>
        <div className="relative mx-auto flex h-40 max-w-sm items-end justify-center">
            <div className="relative flex h-24 w-full items-center gap-2 rounded-xl bg-[#2b2f36] px-4 shadow-md">
                <span className="h-4 w-4 rounded-full bg-[#111] ring-2 ring-[#555]" />
                {[0, 1, 2, 3, 4].map(i => (
                    <span key={i} className="flex h-9 w-9 items-end justify-center rounded-sm bg-[#16181c] pb-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
                    </span>
                ))}
                <span className="relative ml-auto flex flex-col items-center gap-1">
                    <span className="relative block h-4 w-4 rounded-full bg-[#111] ring-2 ring-[#777]">
                        <span className="absolute -inset-1.5 rounded-full ring-[3px] ring-primary animate-pulse" />
                    </span>
                    <span className="text-[9px] uppercase tracking-wide text-[#9ca3af]">Reset</span>
                </span>
            </div>
            <span className="absolute right-0 top-2 flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-[11px] font-medium text-white shadow-lg">
                <CursorClickIcon size={13} weight="fill" /> Press once, quickly
            </span>
        </div>
        <p className="mt-3 text-center text-[11px] text-[#4b5563]">No pin? Unplug the power, wait 5 seconds and plug it back in.</p>
    </div>
)

/** What the terminal prints back, so the user knows it worked. */
const Reply = ({ children }: { children: ReactNode }) => (
    <div className="rounded-lg bg-[#0f1419] px-3 py-2 font-mono text-[11px] leading-5 text-[#d1d5db]">
        <p className="mb-0.5 font-sans text-[10px] uppercase tracking-wide text-[#6b7280]">The router replies</p>
        {children}
    </div>
)

interface Step {
    title: string
    body: ReactNode
    picture: ReactNode
    /** The command to copy on this step. */
    copy?: "mode" | "connect"
    next?: string
}

const STEPS: Step[] = [
    {
        title: "Open WinBox and sign in to the router",
        body: (
            <>
                <p>Connect your computer to the router by cable (any port except port 1) or to its WiFi. Download WinBox from{" "}
                    <a className="text-primary underline" href="https://mikrotik.com/download" target="_blank" rel="noreferrer">mikrotik.com/download</a> and open it.</p>
                <p>Open the <b>Neighbors</b> tab and click your router. Login is <b>admin</b>; the password is on the router's sticker (blank on older routers). Then click <b>Connect</b>.</p>
            </>
        ),
        picture: (
            <Picture shot={{
                src: "/onboarding/winbox-login.png", alt: "WinBox sign-in window with the Neighbors list", w: 658, h: 559, credit: LOGIN_CREDIT,
                marks: [
                    { left: 0.3, top: 49.8, width: 88, height: 3.2, label: "1. Click your router", at: "below" },
                    { left: 12.6, top: 14.3, width: 66.4, height: 7.5, label: "2. Login and password", at: "below" },
                    { left: 70.2, top: 24.6, width: 8.8, height: 4.4, label: "3. Connect", at: "right" },
                ],
            }} />
        ),
    },
    {
        title: "Open a terminal",
        body: <p>In the menu on the left, click <b>New Terminal</b>. A window opens with a prompt like <code className="font-mono">[admin@MikroTik] &gt;</code>: this is where you paste the commands.</p>,
        picture: <Picture shot={terminalShot([{ left: 3.2, top: 80.6, width: 15, height: 3.8, label: "Click New Terminal", at: "right" }])} />,
    },
    {
        title: "Turn on advanced mode",
        body: (
            <>
                <p>Copy the command below. Click inside the terminal, then <b>right-click → Paste</b> (or press Ctrl+V) and press <b>Enter</b>.</p>
                <Reply><p className="text-[#fbbf24]">update: please activate by turning power off or pressing reset or mode button in 5m00s</p></Reply>
                <p>Go to the next step within 5 minutes.</p>
            </>
        ),
        picture: <Picture shot={terminalShot([PASTE_HERE])} />,
        copy: "mode",
        next: "I pressed Enter",
    },
    {
        title: "Confirm on the router",
        body: (
            <>
                <p>Press the <b>reset</b> button on the router <b>once, quickly</b> (use a pen or pin), or unplug the power and plug it back in.</p>
                <p className="flex gap-2 rounded-lg bg-orange-400/10 p-2.5 text-orange-600">
                    <WarningIcon size={16} weight="fill" className="mt-0.5 shrink-0" />
                    Don't hold the button down: holding it for 5 seconds or more erases the router's settings.
                </p>
                <p>The router restarts (about a minute). Then sign in again in WinBox (step 1) and open <b>New Terminal</b> (step 2).</p>
            </>
        ),
        picture: <ResetPicture />,
        next: "It restarted",
    },
    {
        title: "Connect the router to NonyFi",
        body: (
            <>
                <p>Copy the connection command below. In the terminal, <b>right-click → Paste</b>, then press <b>Enter</b>.</p>
                <Reply><p>      status: finished</p></Reply>
                <p>The router downloads its setup and connects. Leave this page open: each stage ticks off below as it happens, usually within two minutes.</p>
            </>
        ),
        picture: <Picture shot={terminalShot([PASTE_HERE])} />,
        copy: "connect",
    },
]

export interface WinboxGuideProps {
    modeCmd: string
    connectCmd: string
    /** Renders a command with its Copy button. */
    renderCommand: (label: string, value: string) => ReactNode
}

const WinboxGuide = ({ modeCmd, connectCmd, renderCommand }: WinboxGuideProps) => {
    const [i, setI] = useState(0)
    const s = STEPS[i]
    const last = i === STEPS.length - 1

    return (
        <div className="flex flex-col gap-4">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Setup steps">
                {STEPS.map((st, k) => (
                    <button
                        key={k}
                        type="button"
                        role="tab"
                        aria-selected={k === i}
                        aria-label={`Step ${k + 1}: ${st.title}`}
                        onClick={() => setI(k)}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${k <= i ? "bg-primary" : "bg-text/10"}`}
                    />
                ))}
            </div>

            <div>
                <p className="text-xs text-text/45">Step {i + 1} of {STEPS.length}</p>
                <h4 className="text-lg font-semibold">{s.title}</h4>
            </div>

            {s.picture}

            <div className="flex flex-col gap-2 text-sm text-text/70">{s.body}</div>

            {s.copy === "mode" && renderCommand("Advanced mode command", modeCmd)}
            {s.copy === "connect" && renderCommand("Connection command", connectCmd)}

            <div className="flex items-center justify-between gap-3 pt-1">
                <button
                    type="button"
                    onClick={() => setI(k => k - 1)}
                    disabled={i === 0}
                    className="flex items-center gap-2 h-10 px-4 rounded-lg bg-text/[0.04] text-sm disabled:invisible"
                >
                    <ArrowLeftIcon size={14} /> Back
                </button>
                {!last && (
                    <button
                        type="button"
                        onClick={() => setI(k => k + 1)}
                        className="flex items-center gap-2 h-10 px-4 rounded-lg bg-primary text-paper text-sm"
                    >
                        {s.next ?? "Next"} <ArrowRightIcon size={14} />
                    </button>
                )}
            </div>
        </div>
    )
}

export default WinboxGuide
