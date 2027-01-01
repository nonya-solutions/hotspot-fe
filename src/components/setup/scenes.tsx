import { CSSProperties, ReactNode } from "react"
import { BatteryFullIcon, CellSignalFullIcon, DotsThreeVerticalIcon, InfoIcon, WifiHighIcon } from "@phosphor-icons/react"
import Clip, { Frame } from "./Clip"
import { useTyped } from "./useTyped"
import {
    Fit, Pointer, Ring, TermLine, WBL, WBT, WEBFIG_TERMINAL, WINBOX_LOGIN, WINBOX_TERMINAL, WINBOX_TERM_LINES,
    WebfigLogin, WebfigTerminal, WinboxLogin, WinboxTerminal, webfigBarLayout, webfigLoginLayout, webfigTermLines,
} from "./replicas"

/**
 * The walkthrough clips the setup assistant plays. Router screens are
 * replicas of the real WinBox and WebFig screens (./replicas) shown at their
 * real size in a real-size phone or browser window, so text and buttons
 * scale exactly as they will on the user's screen. Wiring and the reset
 * button are drawings of the hardware.
 */

export type Device = "phone" | "computer"

const PRIMARY = "#1e8c78"
const INK = "#1f2937"
const MUTED = "#64748b"

/* ------------------------------------------------------------------ */
/* Device frames (real CSS px sizes)                                   */
/* ------------------------------------------------------------------ */

/** A phone at its real size: 390 x 844 screen, status bar and Chrome's address bar. */
const PHONE = { w: 414, h: 880, screenX: 12, screenY: 18, screenW: 390, screenH: 844, pageY: 80 }
const PHONE_PAGE = { w: PHONE.screenW, h: PHONE.screenH - PHONE.pageY }

const PhoneFrame = ({ url, children }: { url: string; children: ReactNode }) => (
    <div style={{ position: "relative", width: PHONE.w, height: PHONE.h, borderRadius: 54, background: "#1b1d21", boxShadow: "inset 0 0 0 2px #3a3d44" }}>
        <div style={{ position: "absolute", left: PHONE.screenX, top: PHONE.screenY, width: PHONE.screenW, height: PHONE.screenH, borderRadius: 42, overflow: "hidden", background: "#fff", fontFamily: "Roboto, 'Segoe UI', system-ui, sans-serif" }}>
            {/* status bar */}
            <div style={{ height: 24, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 26px", fontSize: 13, fontWeight: 600, color: "#111" }}>
                <span>9:41</span>
                <span style={{ display: "flex", gap: 4, alignItems: "center" }}><WifiHighIcon size={14} weight="bold" /><CellSignalFullIcon size={14} weight="fill" /><BatteryFullIcon size={16} weight="fill" /></span>
            </div>
            {/* Chrome toolbar */}
            <div style={{ height: 56, display: "flex", alignItems: "center", gap: 10, padding: "0 10px 0 12px", borderBottom: "1px solid #e3e3e3" }}>
                <div style={{ flex: 1, height: 40, borderRadius: 20, background: "#eef0f3", display: "flex", alignItems: "center", gap: 8, padding: "0 14px", fontSize: 15, color: "#1f1f1f", overflow: "hidden", whiteSpace: "nowrap" }}>
                    <InfoIcon size={16} color="#5f6368" />{url}
                </div>
                <div style={{ width: 22, height: 22, border: "2px solid #444", borderRadius: 5, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>2</div>
                <DotsThreeVerticalIcon size={22} weight="bold" color="#444" />
            </div>
            <div style={{ position: "absolute", left: 0, top: PHONE.pageY, width: PHONE_PAGE.w, height: PHONE_PAGE.h, overflow: "hidden" }}>{children}</div>
        </div>
        <div style={{ position: "absolute", left: PHONE.w / 2 - 50, top: PHONE.screenY + 10, width: 100, height: 8, borderRadius: 4, background: "#1b1d21" }} />
    </div>
)

/** A desktop browser window around a page of w x h px. */
const BrowserFrame = ({ url, w, h, children }: { url: string; w: number; h: number; children: ReactNode }) => (
    <div style={{ position: "relative", width: w, height: h + 46, borderRadius: 10, overflow: "hidden", background: "#fff", boxShadow: "0 0 0 1px #cfd3d8", fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
        <div style={{ height: 46, background: "#eef1f4", display: "flex", alignItems: "center", gap: 14, padding: "0 14px" }}>
            {["#f87171", "#fbbf24", "#34d399"].map(c => <span key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />)}
            <div style={{ flex: 1, height: 30, borderRadius: 15, background: "#fff", display: "flex", alignItems: "center", gap: 8, padding: "0 14px", fontSize: 15, color: "#1f1f1f" }}>
                <InfoIcon size={15} color="#5f6368" />{url}
            </div>
        </div>
        <div style={{ position: "relative", width: w, height: h, overflow: "hidden" }}>{children}</div>
    </div>
)

/** The phone's on-screen keyboard (Gboard-like), with Enter highlighted. */
const Keyboard = ({ enter }: { enter?: boolean }) => {
    const rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
    const key: CSSProperties = { height: 42, borderRadius: 6, background: "#fff", boxShadow: "0 1px 0 #b9bcc2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, color: "#202124" }
    return (
        <div style={{ position: "absolute", left: 0, bottom: 0, width: PHONE_PAGE.w, height: 236, background: "#e8eaed", padding: "10px 4px 0", display: "grid", gap: 10, zIndex: 25 }}>
            {rows.map((r, i) => (
                <div key={r} style={{ display: "flex", gap: 5, padding: `0 ${i === 1 ? 19 : i === 2 ? 44 : 0}px` }}>
                    {r.split("").map(c => <span key={c} style={{ ...key, flex: 1 }}>{c}</span>)}
                </div>
            ))}
            <div style={{ display: "flex", gap: 5 }}>
                <span style={{ ...key, flex: 1.4, background: "#d3d6db", fontSize: 14 }}>?123</span>
                <span style={{ ...key, flex: 5 }} />
                <span style={{ ...key, flex: 1 }}>.</span>
                <span style={{ ...key, flex: 1.4, background: enter ? PRIMARY : "#c2e7ff", color: enter ? "#fff" : "#0b57d0", fontSize: 20 }}>↵</span>
            </div>
        </div>
    )
}
const ENTER_KEY = { x: PHONE_PAGE.w - 4 - 48, y: PHONE_PAGE.h - 42 - 14 + 21 } // centre of the Enter key

/** Android's text menu (Paste) floating above a spot. */
const PastePopup = ({ x, y }: { x: number; y: number }) => (
    <div style={{ position: "absolute", left: x, top: y, padding: "10px 18px", borderRadius: 22, background: "#fff", boxShadow: "0 3px 12px rgba(0,0,0,.25)", fontFamily: "Roboto, 'Segoe UI', sans-serif", fontSize: 15, color: "#202124", zIndex: 26 }}>Paste</div>
)

/** Windows right-click menu with Paste highlighted. */
const ContextMenu = ({ x, y, font = 12 }: { x: number; y: number; font?: number }) => (
    <div style={{ position: "absolute", left: x, top: y, width: font * 8, background: "#f9f9f9", border: "1px solid #cfcfcf", boxShadow: "2px 3px 8px rgba(0,0,0,.25)", fontFamily: "'Segoe UI', sans-serif", fontSize: font, padding: "3px 0", zIndex: 26 }}>
        <div style={{ padding: `${font * 0.25}px ${font}px`, color: "#9a9a9a" }}>Copy</div>
        <div style={{ padding: `${font * 0.25}px ${font}px`, background: "#cce4f7" }}>Paste</div>
    </div>
)

/** Terminal lines after the command is entered, with the router's reply. */
const withCommand = (base: TermLine[], cmd: string, reply: string[] | null, notice?: boolean): TermLine[] => [
    ...base,
    ...(reply ? [{ prompt: true as const, cmd }, ...reply.map(text => (notice ? { text, color: "#b45309" } : text))] : []),
]

export interface TerminalCopy {
    cmd: string
    /** What the router prints back. */
    reply: string[]
    /** Colour the reply as a notice (amber) rather than plain output. */
    notice?: boolean
}

/* ------------------------------------------------------------------ */
/* Wiring                                                              */
/* ------------------------------------------------------------------ */

export const WiringClip = ({ device }: { device: Device }) => {
    const phone = device === "phone"
    const frames: Frame[] = phone
        ? [
              { ms: 1400, caption: "Here's how it should be wired." },
              { ms: 2200, caption: "The internet cable from your Savannah router goes into port 1 of the MikroTik." },
              { ms: 2200, caption: "Your access point goes into port 2, never the last port." },
              { ms: 2000, caption: "Your phone joins the access point's WiFi." },
              { ms: 2600, caption: "Now your phone can open the MikroTik's page at 192.168.88.1." },
          ]
        : [
              { ms: 1400, caption: "Here's how it should be wired." },
              { ms: 2200, caption: "The internet cable from your Savannah router goes into port 1 of the MikroTik." },
              { ms: 2400, caption: "Your computer goes into port 2, 3, 4 or 5 (or joins the MikroTik's WiFi)." },
              { ms: 2600, caption: "Now your computer can reach the MikroTik at 192.168.88.1." },
          ]
    const flowAt = phone ? 4 : 3
    const port = (i: number) => 252 + i * 42
    const cable = (on: boolean): CSSProperties => ({ strokeDasharray: 1, strokeDashoffset: on ? 0 : 1, transition: "stroke-dashoffset 1.2s ease" })
    const c2 = phone ? "M535 104 V 350 H 294 V 238" : "M500 336 H 294 V 238"

    return (
        <Clip frames={frames} aspect={640 / 400}>
            {f => (
                <svg viewBox="0 0 640 400" className="h-full w-full select-none" fontFamily="ui-sans-serif, system-ui" aria-hidden>
                    {/* Savannah router */}
                    <rect x={40} y={50} width={160} height={86} rx={14} fill="#fff" stroke="#cbd5e1" strokeWidth={1.5} />
                    <text x={120} y={86} textAnchor="middle" fontSize={14} fontWeight={600} fill={INK}>Internet router</text>
                    <text x={120} y={106} textAnchor="middle" fontSize={11} fill={MUTED}>Savannah, MTN, Airtel…</text>
                    {[0, 1, 2].map(i => <circle key={i} cx={104 + i * 16} cy={122} r={3} fill="#22c55e" />)}

                    {/* MikroTik */}
                    <rect x={220} y={170} width={230} height={90} rx={14} fill="#2b2f36" />
                    <text x={335} y={196} textAnchor="middle" fontSize={13} fontWeight={600} fill="#fff">MikroTik</text>
                    {[0, 1, 2, 3, 4].map(i => {
                        const lit = (i === 0 && f >= 1) || (i === 1 && f >= 2)
                        return (
                            <g key={i}>
                                <rect x={port(i) - 16} y={210} width={32} height={26} rx={3} fill="#16181c" stroke={lit ? (i === 0 ? "#f59e0b" : PRIMARY) : "none"} strokeWidth={3} style={{ transition: "stroke .3s" }} />
                                <text x={port(i)} y={227} textAnchor="middle" fontSize={11} fontWeight={600} fill="#9ca3af">{i + 1}</text>
                            </g>
                        )
                    })}

                    {/* Cables */}
                    <path d="M120 136 V 330 H 252 V 238" pathLength={1} fill="none" stroke="#f59e0b" strokeWidth={5} strokeLinejoin="round" style={cable(f >= 1)} />
                    <path d={c2} pathLength={1} fill="none" stroke={PRIMARY} strokeWidth={5} strokeLinejoin="round" style={cable(f >= 2)} />
                    {f >= flowAt && (
                        <path d={c2} fill="none" stroke="#fff" strokeWidth={2} strokeDasharray="5 9" className="animate-[dash-flow_1s_linear_infinite]" />
                    )}

                    <g style={{ opacity: f >= 1 ? 1 : 0, transition: "opacity .4s" }}>
                        <rect x={128} y={282} width={112} height={24} rx={12} fill="#fef3c7" />
                        <text x={184} y={298} textAnchor="middle" fontSize={11} fontWeight={600} fill="#92400e">Port 1 = internet</text>
                    </g>
                    <g style={{ opacity: f >= 2 ? 1 : 0, transition: "opacity .4s" }}>
                        <rect x={330} y={phone ? 358 : 346} width={150} height={24} rx={12} fill="#d9f2ec" />
                        <text x={405} y={phone ? 374 : 362} textAnchor="middle" fontSize={11} fontWeight={600} fill="#14614f">{phone ? "Port 2 = access point" : "Ports 2–5 = your network"}</text>
                    </g>

                    {phone ? (
                        <>
                            {/* Access point */}
                            <rect x={470} y={40} width={130} height={64} rx={32} fill="#fff" stroke="#cbd5e1" strokeWidth={1.5} />
                            <text x={535} y={77} textAnchor="middle" fontSize={12} fontWeight={600} fill={INK}>Access point</text>
                            {/* Phone */}
                            <rect x={560} y={200} width={46} height={84} rx={9} fill="#fff" stroke="#94a3b8" strokeWidth={2} />
                            <rect x={566} y={210} width={34} height={60} rx={3} fill={f >= 3 ? "#d9f2ec" : "#eef1f4"} style={{ transition: "fill .4s" }} />
                            {[10, 18, 26].map((r, i) => (
                                <path
                                    key={r}
                                    d={`M${583 - r} ${188 - r * 0.2} Q583 ${188 - r * 1.1} ${583 + r} ${188 - r * 0.2}`}
                                    fill="none" stroke={PRIMARY} strokeWidth={3} strokeLinecap="round"
                                    style={{ opacity: f >= 3 ? 1 : 0, transition: `opacity .3s ${i * 0.2}s` }}
                                />
                            ))}
                        </>
                    ) : (
                        <>
                            {/* Laptop */}
                            <rect x={500} y={286} width={104} height={64} rx={6} fill="#fff" stroke="#94a3b8" strokeWidth={2} />
                            <rect x={508} y={294} width={88} height={48} rx={2} fill={f >= 2 ? "#d9f2ec" : "#eef1f4"} style={{ transition: "fill .4s" }} />
                            <rect x={488} y={350} width={128} height={8} rx={4} fill="#94a3b8" />
                        </>
                    )}

                    <g style={{ opacity: f >= flowAt ? 1 : 0, transition: "opacity .4s" }}>
                        <rect x={265} y={132} width={140} height={28} rx={14} fill={PRIMARY} />
                        <text x={335} y={150} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">✓ 192.168.88.1</text>
                    </g>
                </svg>
            )}
        </Clip>
    )
}

/* ------------------------------------------------------------------ */
/* WebFig: open and sign in                                            */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Reset button                                                        */
/* ------------------------------------------------------------------ */

export const ResetClip = () => {
    const frames: Frame[] = [
        { ms: 1700, caption: "Find the small RESET hole or button on the router." },
        { ms: 900, caption: "Press it once with a pen or pin…" },
        { ms: 1300, caption: "…and let go straight away." },
        { ms: 2200, caption: "Don't hold it: holding for 5 seconds or more erases the router's settings." },
        { ms: 2800, caption: "The router restarts. The lights go off and come back in about a minute. (Unplugging the power for 5 seconds works too.)" },
    ]
    return (
        <Clip frames={frames} aspect={640 / 400}>
            {f => {
                const pressed = f === 1
                return (
                    <svg viewBox="0 0 640 400" className="h-full w-full select-none" fontFamily="ui-sans-serif, system-ui" aria-hidden>
                        <rect x={60} y={130} width={520} height={140} rx={16} fill="#2b2f36" />
                        <circle cx={108} cy={200} r={14} fill="#111" stroke="#555" strokeWidth={3} />
                        <text x={108} y={240} textAnchor="middle" fontSize={10} fill="#9ca3af">POWER</text>
                        {[0, 1, 2, 3, 4].map(i => (
                            <g key={i}>
                                <rect x={144 + i * 58} y={176} width={46} height={44} rx={3} fill="#16181c" />
                                <circle
                                    cx={167 + i * 58} cy={210} r={3.5}
                                    fill={f === 4 && i > 1 ? "#374151" : "#22c55e"}
                                    className={f === 4 && i <= 1 ? "blink" : undefined}
                                />
                            </g>
                        ))}
                        <circle cx={500} cy={200} r={9} fill="#111" stroke="#777" strokeWidth={2} />
                        <circle cx={500} cy={200} r={20} fill="none" stroke={PRIMARY} strokeWidth={3} className="animate-pulse" style={{ opacity: f <= 2 ? 1 : 0, transition: "opacity .3s" }} />
                        <text x={500} y={240} textAnchor="middle" fontSize={10} fill="#9ca3af">RESET</text>

                        {/* pin */}
                        <g style={{ transform: pressed ? "translate(0px, 0px)" : "translate(40px, -40px)", transition: "transform .35s ease", opacity: f <= 3 ? 1 : 0 }}>
                            <line x1={502} y1={198} x2={590} y2={110} stroke="#cbd5e1" strokeWidth={5} strokeLinecap="round" />
                            <circle cx={594} cy={106} r={7} fill="#94a3b8" />
                        </g>

                        <g style={{ opacity: f === 3 ? 1 : 0, transition: "opacity .3s" }}>
                            <rect x={360} y={296} width={250} height={34} rx={17} fill="#fee2e2" />
                            <text x={485} y={318} textAnchor="middle" fontSize={13} fontWeight={700} fill="#b91c1c">✕ Holding 5 s = settings erased</text>
                        </g>
                        <g style={{ opacity: f === 4 ? 1 : 0, transition: "opacity .3s" }}>
                            <rect x={230} y={296} width={180} height={34} rx={17} fill="#d9f2ec" />
                            <text x={320} y={318} textAnchor="middle" fontSize={13} fontWeight={700} fill="#14614f">Restarting… ~1 min</text>
                        </g>
                        <g style={{ opacity: f === 1 || f === 2 ? 1 : 0, transition: "opacity .3s" }}>
                            <rect x={380} y={70} width={120} height={30} rx={15} fill={PRIMARY} />
                            <text x={440} y={90} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">{f === 1 ? "Press" : "Let go"}</text>
                        </g>
                    </svg>
                )
            }}
        </Clip>
    )
}

/* ------------------------------------------------------------------ */
/* WinBox (real screenshots)                                           */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* WebFig: sign in, open Terminal, paste, Enter (phone or computer)    */
/* ------------------------------------------------------------------ */

const center = (b: { x: number; y: number; w: number; h: number }) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })

export const WebfigSessionClip = ({ device, cmd, reply, notice }: { device: Device } & TerminalCopy) => {
    const phone = device === "phone"
    const tap = phone ? "Tap" : "Click"
    const frames: Frame[] = [
        { ms: 1900, caption: "Your router's page opens in a new tab." },
        { ms: 1500, caption: "Login is already filled in: admin." },
        { ms: 2300, caption: "Type the password from the sticker on the router (on older routers, leave it empty)." },
        { ms: 1500, caption: `${tap} Login.` },
        { ms: 1900, caption: `${tap} Terminal at the top.` },
        { ms: 1500, caption: `${tap} inside the terminal.` },
        { ms: 1900, caption: phone ? "Press and hold, then tap Paste." : "Right-click and choose Paste (or press Ctrl+V)." },
        { ms: 1700, caption: phone ? "The command appears. Tap Enter (↵) on the keyboard." : "The command appears. Press Enter." },
        { ms: 3200, caption: <>The router replies: <i>{reply.join(" ")}</i></> },
    ]
    const aspect = phone ? PHONE.w / PHONE.h : WEBFIG_TERMINAL.w / (WEBFIG_TERMINAL.h + 46)
    return (
        <Clip frames={frames} aspect={aspect}>
            {f => <WebfigSession f={f} phone={phone} cmd={cmd} reply={reply} notice={notice} />}
        </Clip>
    )
}

const WebfigSession = ({ f, phone, cmd, reply, notice }: { f: number; phone: boolean } & TerminalCopy) => {
    const password = useTyped("••••••••", f >= 2, 900)
    const W = phone ? PHONE_PAGE.w : WEBFIG_TERMINAL.w
    const H = phone ? PHONE_PAGE.h : WEBFIG_TERMINAL.h
    const kind = phone ? "finger" : "arrow"
    const size = phone ? 1.15 : 2
    let page: ReactNode

    if (f <= 3) {
        const L = webfigLoginLayout(W, H)
        const target = f <= 1 ? center(L.login) : f === 2 ? center(L.password) : center(L.button)
        page = (
            <>
                <WebfigLogin w={W} h={H} password={f >= 2 ? password : ""} />
                <Ring {...L.login} show={f === 1} />
                <Ring {...L.password} show={f === 2} />
                <Ring {...L.button} show={f === 3} />
                <Pointer kind={kind} size={size} x={target.x + (phone ? 0 : 20)} y={target.y + (phone ? 0 : 4)} click={f === 3} show={f >= 1} />
            </>
        )
    } else {
        const keyboard = phone && f >= 5
        const h = keyboard ? H - 236 : H
        const bar = webfigBarLayout(W, phone)
        const promptY = h - (phone ? 6 : 20) - 8 - 15.5
        const lines = withCommand(webfigTermLines(), cmd, f >= 8 ? reply : null, notice)
        const pt =
            f === 4 ? { ...center(bar.terminal), show: true, click: true }
            : f === 5 ? { x: W / 2, y: promptY - 40, show: true, click: true }
            : f === 6 ? (phone ? { x: 78, y: promptY - 34, show: true, click: true } : { x: 330, y: promptY - 46, show: true, click: true })
            : f === 7 && phone ? { ...ENTER_KEY, show: true, click: true }
            : { x: W / 2, y: promptY - 40, show: false, click: false }
        page = (
            <>
                <div style={{ position: "absolute", left: 0, top: 0, width: W, height: h }}>
                    <WebfigTerminal w={W} h={h} compact={phone} active={f === 4 ? "Quick Set" : "Terminal"} lines={lines} typed={f === 7 ? cmd : ""} cursor={f >= 5} />
                </div>
                <Ring {...bar.terminal} show={f === 4} />
                {f === 6 && (phone ? <PastePopup x={40} y={promptY - 53} /> : <ContextMenu x={300} y={promptY - 80} font={24} />)}
                {keyboard && <Keyboard enter={f === 7} />}
                {!phone && f === 7 && (
                    <div style={{ position: "absolute", right: 40, top: promptY - 70, padding: "10px 20px", borderRadius: 10, border: `4px solid ${PRIMARY}`, background: "#fff", fontSize: 30, fontWeight: 700, zIndex: 26 }}>Enter ⏎</div>
                )}
                <Pointer kind={kind} size={size} x={pt.x + (phone ? 0 : 0)} y={pt.y} click={pt.click} show={pt.show} />
            </>
        )
    }

    return phone ? (
        <Fit w={PHONE.w} h={PHONE.h}><PhoneFrame url="192.168.88.1">{page}</PhoneFrame></Fit>
    ) : (
        <Fit w={W} h={H + 46}><BrowserFrame url="192.168.88.1/webfig/" w={W} h={H}>{page}</BrowserFrame></Fit>
    )
}

/* ------------------------------------------------------------------ */
/* WinBox: sign in, New Terminal, paste, Enter                         */
/* ------------------------------------------------------------------ */

export const WinboxSessionClip = ({ cmd, reply, notice }: TerminalCopy) => {
    const frames: Frame[] = [
        { ms: 1900, caption: "Open WinBox. Your router shows up on the Neighbors tab." },
        { ms: 1500, caption: "Click your router." },
        { ms: 2300, caption: "Login: admin. Password: the one on the router's sticker (empty on older routers)." },
        { ms: 1500, caption: "Click Connect." },
        { ms: 1900, caption: "Click New Terminal in the menu on the left." },
        { ms: 2100, caption: "Click inside the terminal, then right-click and choose Paste." },
        { ms: 1700, caption: "The command appears. Press Enter." },
        { ms: 3200, caption: <>The router replies: <i>{reply.join(" ")}</i></> },
    ]
    return (
        <Clip frames={frames} aspect={WINBOX_TERMINAL.w / WINBOX_LOGIN.h}>
            {f => <WinboxSession f={f} cmd={cmd} reply={reply} notice={notice} />}
        </Clip>
    )
}

const WinboxSession = ({ f, cmd, reply, notice }: { f: number } & TerminalCopy) => {
    const password = useTyped("••••••••", f >= 2, 900)
    if (f <= 3) {
        const target = f === 0 ? center(WBL.neighborsTab) : f === 1 ? { x: 160, y: 287 } : f === 2 ? { x: 300, y: 112 } : center(WBL.connect)
        return (
            <Fit w={WINBOX_LOGIN.w} h={WINBOX_LOGIN.h}>
                <div style={{ position: "relative", boxShadow: "0 0 0 1px #8a8a8a" }}>
                    <WinboxLogin password={f >= 2 ? password : "••••••••"} selected={f >= 1} />
                    <Ring {...WBL.neighborsTab} show={f === 0} radius={3} width={2} />
                    <Ring {...WBL.row} show={f === 1} radius={3} width={2} />
                    <Ring {...WBL.fields} show={f === 2} radius={3} width={2} />
                    <Ring {...WBL.connect} show={f === 3} radius={3} width={2} />
                    <Pointer x={target.x} y={target.y} click={f === 1 || f === 3} />
                </div>
            </Fit>
        )
    }
    const lines = withCommand(WINBOX_TERM_LINES, cmd, f >= 7 ? reply : null, notice)
    const target = f === 4 ? center(WBT.newTerminal) : f === 5 ? { x: 360, y: WBT.prompt.y + 6 } : { x: 380, y: 300 }
    return (
        <Fit w={WINBOX_TERMINAL.w} h={WINBOX_TERMINAL.h}>
            <div style={{ position: "relative", boxShadow: "0 0 0 1px #8a8a8a" }}>
                <WinboxTerminal terminal={f >= 5} lines={lines} typed={f === 6 ? cmd : ""} cursor />
                <Ring {...WBT.newTerminal} show={f === 4} radius={3} width={2} />
                <Ring {...WBT.prompt} show={f === 5} radius={3} width={2} />
                {f === 5 && <ContextMenu x={366} y={WBT.prompt.y - 52} />}
                {f === 6 && (
                    <div style={{ position: "absolute", right: 46, top: WBT.prompt.y - 44, padding: "4px 10px", border: `2px solid ${PRIMARY}`, borderRadius: 5, background: "#fff", fontFamily: "'Segoe UI', sans-serif", fontSize: 14, fontWeight: 700, zIndex: 26 }}>Enter ⏎</div>
                )}
                <Pointer x={f === 5 ? 372 : target.x} y={f === 5 ? WBT.prompt.y - 30 : target.y} click={f === 4 || f === 5} show={f <= 5} />
            </div>
        </Fit>
    )
}
