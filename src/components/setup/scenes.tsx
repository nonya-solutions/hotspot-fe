import { CSSProperties, ReactNode } from "react"
import Clip, { Frame } from "./Clip"
import { useTyped } from "./useTyped"

/**
 * The walkthrough clips the setup assistant plays. WebFig, wiring and the
 * reset button are drawn (SVG, 640x400); the WinBox clips animate a pointer
 * over real WinBox screenshots (public/onboarding, see CREDITS.md there),
 * which are shown unmodified with the highlights drawn on top.
 */

export type Device = "phone" | "computer"

const PRIMARY = "#1e8c78"
const INK = "#1f2937"
const MUTED = "#64748b"
const ease = "0.7s cubic-bezier(.4,0,.2,1)"

/* ------------------------------------------------------------------ */
/* Shared SVG bits                                                     */
/* ------------------------------------------------------------------ */

/** A finger tap (phone) or mouse pointer (computer) that glides between targets. */
const Pointer = ({ x, y, kind, tap, show = true }: { x: number; y: number; kind: "finger" | "arrow"; tap?: boolean; show?: boolean }) => (
    <g style={{ transform: `translate(${x}px, ${y}px)`, transition: `transform ${ease}, opacity .3s`, opacity: show ? 1 : 0 }}>
        {tap && <circle r={16} fill={PRIMARY} opacity={0.35} className="tap-ripple" />}
        {kind === "finger" ? (
            <circle r={9} fill="#fff" fillOpacity={0.85} stroke={PRIMARY} strokeWidth={3} />
        ) : (
            <path d="M0 0 L0 17 L4.6 12.6 L7.8 19.6 L10.6 18.4 L7.4 11.4 L13.4 11.4 Z" fill="#111" stroke="#fff" strokeWidth={1.3} strokeLinejoin="round" />
        )}
    </g>
)

/** A pulsing highlight box. */
const Ring = ({ x, y, w, h, show }: { x: number; y: number; w: number; h: number; show: boolean }) => (
    <rect
        x={x - 4} y={y - 4} width={w + 8} height={h + 8} rx={8}
        fill="none" stroke={PRIMARY} strokeWidth={3}
        className={show ? "animate-pulse" : undefined}
        style={{ opacity: show ? 1 : 0, transition: "opacity .3s" }}
    />
)

const wrap = (s: string, n: number) => {
    const out: string[] = []
    for (let i = 0; i < s.length; i += n) out.push(s.slice(i, i + n))
    return out.length ? out : [""]
}

interface Screen { x: number; y: number; w: number; h: number }

/** A phone or a browser window; the scene draws inside `screen`. */
const DeviceFrame = ({ device, url, children }: { device: Device; url: ReactNode; children: (s: Screen) => ReactNode }) => {
    const s: Screen = device === "phone" ? { x: 232, y: 30, w: 176, h: 346 } : { x: 40, y: 50, w: 560, h: 330 }
    return (
        <svg viewBox={device === "phone" ? "214 0 212 400" : "0 0 640 400"} className="h-full w-full select-none" aria-hidden>
            {device === "phone" ? (
                <>
                    <rect x={222} y={6} width={196} height={388} rx={30} fill="#1f2937" />
                    <rect x={300} y={15} width={40} height={6} rx={3} fill="#374151" />
                    <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={8} fill="#fff" />
                </>
            ) : (
                <>
                    <rect x={40} y={20} width={560} height={360} rx={12} fill="#fff" stroke="#cbd5e1" />
                    <path d="M40 50 V32 a12 12 0 0 1 12 -12 H588 a12 12 0 0 1 12 12 V50 Z" fill="#eef1f4" />
                    {["#f87171", "#fbbf24", "#34d399"].map((c, i) => <circle key={c} cx={58 + i * 16} cy={35} r={5} fill={c} />)}
                </>
            )}
            {/* address bar */}
            <rect x={s.x + 8} y={s.y + 8} width={s.w - 16} height={26} rx={13} fill="#eef1f4" />
            <text x={s.x + 22} y={s.y + 25} fontSize={12} fill={INK} fontFamily="ui-sans-serif, system-ui">{url}</text>
            {children(s)}
        </svg>
    )
}

/** WebFig's top bar, with one button highlighted. */
const WebfigBar = ({ s, active }: { s: Screen; active?: "Terminal" }) => {
    const names = ["Quick Set", "WebFig", "Terminal"]
    const bw = Math.min(90, (s.w - 24) / 3)
    const x0 = s.x + s.w - 12 - bw * 3
    return (
        <g fontFamily="ui-sans-serif, system-ui" fontSize={s.w < 300 ? 10 : 12}>
            <rect x={s.x} y={s.y + 42} width={s.w} height={32} fill="#e9edf2" />
            {s.w > 300 && <text x={s.x + 14} y={s.y + 63} fontWeight={700} fill={INK}>RouterOS</text>}
            {names.map((n, i) => (
                <g key={n}>
                    <rect x={x0 + i * bw + 2} y={s.y + 47} width={bw - 4} height={22} rx={4} fill={active === n ? "#fff" : "transparent"} stroke={active === n ? "#94a3b8" : "none"} />
                    <text x={x0 + i * bw + bw / 2} y={s.y + 62} textAnchor="middle" fill={INK} fontWeight={active === n ? 700 : 400}>{n}</text>
                </g>
            ))}
        </g>
    )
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
              { ms: 2200, caption: "Your access point goes into port 2, 3, 4 or 5." },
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
                        <text x={405} y={phone ? 374 : 362} textAnchor="middle" fontSize={11} fontWeight={600} fill="#14614f">Ports 2–5 = your network</text>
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

export const WebfigLoginClip = ({ device }: { device: Device }) => {
    const phone = device === "phone"
    const tap = phone ? "Tap" : "Click"
    const frames: Frame[] = [
        { ms: 1400, caption: `Open the browser on your ${phone ? "phone" : "computer"} (Chrome is fine).` },
        { ms: 2000, caption: "Type 192.168.88.1 in the address bar and go." },
        { ms: 2400, caption: "The router's page opens. Login: admin. Password: the one on the router's sticker." },
        { ms: 1500, caption: `${tap} Login.` },
        { ms: 2200, caption: `${tap} Terminal at the top.` },
    ]
    return (
        <Clip frames={frames} aspect={device === "phone" ? 212 / 400 : 640 / 400}>
            {f => <WebfigLoginScene f={f} device={device} />}
        </Clip>
    )
}

const WebfigLoginScene = ({ f, device }: { f: number; device: Device }) => {
    const url = useTyped("192.168.88.1", f >= 1, 900)
    const user = useTyped("admin", f >= 2, 500)
    const pass = useTyped("••••••••", f >= 2, 900)
    const kind = device === "phone" ? "finger" : "arrow"
    return (
        <DeviceFrame device={device} url={f >= 1 ? url : <tspan fill="#94a3b8">Search or type a web address</tspan>}>
            {s => {
                const colW = Math.min(s.w - 28, 260)
                const cx = s.x + (s.w - colW) / 2
                const top = s.y + 56
                const btn = { x: cx, y: top + 178, w: colW, h: 32 }
                if (f >= 4) {
                    const bw = Math.min(90, (s.w - 24) / 3)
                    const tx = s.x + s.w - 12 - bw + bw / 2
                    return (
                        <g fontFamily="ui-sans-serif, system-ui">
                            <WebfigBar s={s} />
                            <Ring x={s.x + s.w - 12 - bw + 2} y={s.y + 47} w={bw - 4} h={22} show />
                            {["Interfaces", "Wireless", "Bridge", "IP", "System", "Tools"].map((n, i) => (
                                <g key={n}>
                                    <rect x={s.x + 10} y={s.y + 86 + i * 30} width={Math.min(s.w - 20, 200)} height={24} rx={4} fill="#f4f6f8" />
                                    <text x={s.x + 20} y={s.y + 102 + i * 30} fontSize={11} fill={MUTED}>{n}</text>
                                </g>
                            ))}
                            <Pointer x={tx + 14} y={s.y + 68} kind={kind} tap />
                        </g>
                    )
                }
                return (
                    <g fontFamily="ui-sans-serif, system-ui" style={{ opacity: f >= 2 ? 1 : 0, transition: "opacity .4s" }}>
                        <text x={cx} y={top + 22} fontSize={20} fontWeight={700} fill={INK}>RouterOS</text>
                        <text x={cx} y={top + 42} fontSize={11} fill={MUTED}>WebFig login</text>
                        <text x={cx} y={top + 72} fontSize={11} fill={INK}>Login</text>
                        <rect x={cx} y={top + 78} width={colW} height={28} rx={4} fill="#fff" stroke="#cbd5e1" />
                        <text x={cx + 8} y={top + 97} fontSize={12} fill={INK}>{user}</text>
                        <text x={cx} y={top + 128} fontSize={11} fill={INK}>Password</text>
                        <rect x={cx} y={top + 134} width={colW} height={28} rx={4} fill="#fff" stroke="#cbd5e1" />
                        <text x={cx + 8} y={top + 153} fontSize={12} fill={INK}>{pass}</text>
                        <rect x={btn.x} y={btn.y} width={btn.w} height={btn.h} rx={5} fill="#3f6aa8" />
                        <text x={btn.x + btn.w / 2} y={btn.y + 21} textAnchor="middle" fontSize={12} fontWeight={600} fill="#fff">Login</text>
                        <Ring x={btn.x} y={btn.y} w={btn.w} h={btn.h} show={f === 3} />
                        <Pointer x={btn.x + btn.w / 2} y={btn.y + btn.h / 2} kind={kind} tap={f === 3} show={f === 3} />
                    </g>
                )
            }}
        </DeviceFrame>
    )
}

/* ------------------------------------------------------------------ */
/* WebFig: paste a command into Terminal                               */
/* ------------------------------------------------------------------ */

export interface TerminalCopy {
    cmd: string
    /** What the router prints back. */
    reply: string[]
    /** Colour the reply as a notice (amber) rather than plain output. */
    notice?: boolean
}

export const WebfigTerminalClip = ({ device, cmd, reply, notice }: { device: Device } & TerminalCopy) => {
    const phone = device === "phone"
    const frames: Frame[] = [
        { ms: 1500, caption: phone ? "Tap inside the black terminal." : "Click inside the black terminal." },
        { ms: 1700, caption: phone ? "Press and hold, then tap Paste." : "Right-click and choose Paste (or press Ctrl+V)." },
        { ms: 1600, caption: "The command appears after the prompt." },
        { ms: 1500, caption: phone ? "Tap Enter (Go) on the keyboard." : "Press Enter." },
        { ms: 2800, caption: <>The router replies: <i>{reply.join(" ")}</i></> },
    ]
    return (
        <Clip frames={frames} aspect={device === "phone" ? 212 / 400 : 640 / 400}>
            {f => (
                <DeviceFrame device={device} url={device === "phone" ? "192.168.88.1/webfig" : "192.168.88.1/webfig/#Terminal"}>
                    {s => {
                        const kb = phone && f === 3 ? 92 : 0
                        const area = { x: s.x + 6, y: s.y + 80, w: s.w - 12, h: s.h - 86 - kb }
                        const per = Math.floor((area.w - 16) / 6.3)
                        const prompt = "[admin@MikroTik] > "
                        const lines = wrap(prompt + (f >= 2 ? cmd : ""), per)
                        const replyLines = reply.flatMap(l => wrap(l, per))
                        const maxCmd = Math.max(2, Math.floor((area.h - 40) / 15) - (f >= 4 ? replyLines.length + 1 : 0))
                        const shown = lines.length > maxCmd ? [...lines.slice(0, maxCmd - 1), lines[maxCmd - 1].slice(0, -1) + "…"] : lines
                        const endY = area.y + 18 + (shown.length - 1) * 15
                        const kind = phone ? "finger" : "arrow"
                        return (
                            <g fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
                                <WebfigBar s={s} active="Terminal" />
                                <rect x={area.x} y={area.y} width={area.w} height={area.h} rx={4} fill="#0f1419" style={{ transition: "height .3s" }} />
                                {shown.map((l, i) => (
                                    <text key={i} x={area.x + 8} y={area.y + 18 + i * 15} fontSize={10.5} fill="#d1d5db">
                                        {i === 0 ? <><tspan fill="#4ade80">{l.slice(0, prompt.length)}</tspan>{l.slice(prompt.length)}</> : l}
                                    </text>
                                ))}
                                {f >= 4 && replyLines.map((r, i) => (
                                    <text key={i} x={area.x + 8} y={endY + 15 * (i + 1)} fontSize={10.5} fill={notice ? "#fbbf24" : "#d1d5db"}>
                                        {r}
                                    </text>
                                ))}
                                {f < 4 && <rect x={area.x + 8 + ((f >= 2 ? lines[lines.length - 1].length : prompt.length) % per) * 6.3} y={endY - 9} width={6} height={11} fill="#d1d5db" className="blink" />}

                                {f === 1 && (
                                    <g fontFamily="ui-sans-serif, system-ui">
                                        <rect x={area.x + 30} y={area.y + 28} width={64} height={28} rx={6} fill={phone ? "#334155" : "#fff"} stroke={phone ? "none" : "#cbd5e1"} />
                                        <text x={area.x + 62} y={area.y + 46} textAnchor="middle" fontSize={12} fontWeight={600} fill={phone ? "#fff" : INK}>Paste</text>
                                    </g>
                                )}
                                {kb > 0 && (
                                    <g>
                                        <rect x={s.x} y={s.y + s.h - kb} width={s.w} height={kb} fill="#d1d5db" />
                                        {[0, 1, 2].map(r =>
                                            Array.from({ length: 8 - r }).map((_, k) => (
                                                <rect key={`${r}-${k}`} x={s.x + 6 + r * 9 + k * 20} y={s.y + s.h - kb + 6 + r * 27} width={16} height={22} rx={3} fill="#fff" />
                                            )),
                                        )}
                                        <rect x={s.x + s.w - 50} y={s.y + s.h - 34} width={44} height={24} rx={4} fill={PRIMARY} />
                                        <text x={s.x + s.w - 28} y={s.y + s.h - 18} textAnchor="middle" fontSize={11} fontWeight={700} fill="#fff" fontFamily="ui-sans-serif, system-ui">Go</text>
                                    </g>
                                )}
                                {!phone && f === 3 && (
                                    <g fontFamily="ui-sans-serif, system-ui">
                                        <rect x={area.x + area.w - 96} y={area.y + area.h - 44} width={84} height={32} rx={6} fill="#fff" stroke={PRIMARY} strokeWidth={2} />
                                        <text x={area.x + area.w - 54} y={area.y + area.h - 23} textAnchor="middle" fontSize={13} fontWeight={700} fill={INK}>Enter ⏎</text>
                                    </g>
                                )}
                                <Pointer
                                    kind={kind}
                                    tap={f <= 1 || (phone && f === 3)}
                                    show={f <= 1 || (phone && f === 3)}
                                    x={phone && f === 3 ? s.x + s.w - 28 : f === 1 ? area.x + 86 : area.x + area.w / 2}
                                    y={phone && f === 3 ? s.y + s.h - 22 : f === 1 ? area.y + 42 : area.y + 60}
                                />
                            </g>
                        )
                    }}
                </DeviceFrame>
            )}
        </Clip>
    )
}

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

export const LOGIN_CREDIT = (
    <>
        WinBox screenshot:{" "}
        <a href="https://commons.wikimedia.org/wiki/File:Tampilan_Login_Winbox.png" target="_blank" rel="noreferrer" className="underline">Maxnaki123424245</a>,{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY-SA 4.0</a>, via Wikimedia Commons
    </>
)
export const TERMINAL_CREDIT = (
    <>
        WinBox screenshot:{" "}
        <a href="https://commons.wikimedia.org/wiki/File:Winbox_displaying_RouterOS_shell.png" target="_blank" rel="noreferrer" className="underline">MikroTik</a>, GPL v2, via Wikimedia Commons
    </>
)

interface Box { left: number; top: number; width: number; height: number }

/** Highlight box over a screenshot, in % of the image. */
const ShotRing = ({ b, show }: { b: Box; show: boolean }) => (
    <span
        className="pointer-events-none absolute rounded-md ring-[3px] ring-primary animate-pulse"
        style={{ left: `${b.left - 0.6}%`, top: `${b.top - 0.8}%`, width: `${b.width + 1.2}%`, height: `${b.height + 1.6}%`, opacity: show ? 1 : 0, transition: "opacity .3s" }}
    />
)

/** Mouse pointer over a screenshot; its tip sits at (x, y) in %. */
const ShotPointer = ({ x, y, click }: { x: number; y: number; click?: boolean }) => (
    <span className="pointer-events-none absolute z-20" style={{ left: `${x}%`, top: `${y}%`, transition: `left ${ease}, top ${ease}` }}>
        {click && <span key={`${x}-${y}`} className="tap-ripple absolute -left-[1.6cqw] -top-[1.6cqw] h-[3.2cqw] w-[3.2cqw] rounded-full bg-primary/40" />}
        <svg viewBox="0 0 14 20" className="relative block w-[2.4cqw]" aria-hidden>
            <path d="M0 0 L0 17 L4.6 12.6 L7.8 19.6 L10.6 18.4 L7.4 11.4 L13.4 11.4 Z" fill="#111" stroke="#fff" strokeWidth={1.3} strokeLinejoin="round" />
        </svg>
    </span>
)

const Shot = ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} loading="eager" draggable={false} className="absolute inset-0 h-full w-full select-none rounded-lg border border-black/10 bg-white shadow-sm" />
)

export const WinboxLoginClip = () => {
    const frames: Frame[] = [
        { ms: 1600, caption: "Open WinBox and go to the Neighbors tab: your router is listed there." },
        { ms: 1800, caption: "Click your router in the list." },
        { ms: 2400, caption: "Login is admin. The password is on the router's sticker (blank on older routers)." },
        { ms: 1800, caption: "Click Connect." },
    ]
    const neighbors: Box = { left: 9.3, top: 37.2, width: 9.6, height: 4.8 }
    const row: Box = { left: 0.3, top: 49.8, width: 88, height: 3.2 }
    const fields: Box = { left: 12.6, top: 14.3, width: 66.4, height: 7.5 }
    const connect: Box = { left: 70.2, top: 24.6, width: 8.8, height: 4.4 }
    return (
        <Clip frames={frames} aspect={658 / 559} credit={LOGIN_CREDIT}>
            {f => {
                const [x, y] = [[14, 40], [30, 51.4], [45, 19.5], [74.6, 26.8]][f]
                return (
                    <>
                        <Shot src="/onboarding/winbox-login.png" alt="WinBox sign-in window with the Neighbors list" />
                        <ShotRing b={neighbors} show={f === 0} />
                        <ShotRing b={row} show={f === 1} />
                        <ShotRing b={fields} show={f === 2} />
                        <ShotRing b={connect} show={f === 3} />
                        <ShotPointer x={x} y={y} click={f === 1 || f === 3} />
                    </>
                )
            }}
        </Clip>
    )
}

export const WinboxTerminalClip = ({ cmd, reply, notice, openTerminal = true }: TerminalCopy & { openTerminal?: boolean }) => {
    const frames: Frame[] = [
        ...(openTerminal ? [{ ms: 1700, caption: "Click New Terminal in the menu on the left." }] : []),
        { ms: 2000, caption: "Click inside the terminal, then right-click and choose Paste." },
        { ms: 1600, caption: "The command appears. Press Enter." },
        { ms: 2800, caption: <>The router replies: <i>{reply.join(" ")}</i></> },
    ]
    const newTerminal: Box = { left: 3.2, top: 80.6, width: 15, height: 3.8 }
    const promptLine: Box = { left: 19.8, top: 91.8, width: 76.5, height: 4.2 }
    const off = openTerminal ? 0 : 1
    return (
        <Clip frames={frames} aspect={761 / 499} credit={TERMINAL_CREDIT}>
            {raw => {
                const f = raw + off // 0 open, 1 paste, 2 enter, 3 reply
                const [x, y] = f === 0 ? [10.7, 82.5] : [44, 93.6]
                return (
                    <>
                        <Shot src="/onboarding/winbox-terminal.png" alt="WinBox with the New Terminal window open" />
                        <ShotRing b={newTerminal} show={f === 0} />
                        <ShotRing b={promptLine} show={f === 1} />
                        {f >= 2 && (
                            <div
                                className="absolute overflow-hidden bg-white font-mono leading-[1.3] text-black"
                                style={{ left: "19.8%", width: "75.6%", top: f === 3 ? `${91.8 - 4.4 * (reply.length + 1)}%` : "91.8%", bottom: "4%", fontSize: "1.55cqw", padding: "0 0.4cqw" }}
                            >
                                <p className="truncate"><span className="text-[#15803d]">[admin@MikroTik] &gt;</span> {cmd}</p>
                                {f === 3 && reply.map((r, i) => <p key={i} className={`truncate ${notice ? "text-[#b45309]" : ""}`}>{r}</p>)}
                                {f === 3 && <p><span className="text-[#15803d]">[admin@MikroTik] &gt;</span></p>}
                            </div>
                        )}
                        {f === 1 && (
                            <span className="absolute z-10 overflow-hidden rounded border border-black/20 bg-white text-black shadow-lg" style={{ left: "45%", top: "80%", fontSize: "1.5cqw" }}>
                                <span className="block px-[1cqw] py-[0.3cqw] text-black/40">Copy</span>
                                <span className="block bg-[#cfe3ff] px-[1cqw] py-[0.3cqw]">Paste</span>
                            </span>
                        )}
                        {f === 2 && (
                            <span className="absolute z-10 rounded-md border-2 border-primary bg-white px-[1cqw] py-[0.4cqw] font-semibold text-black shadow" style={{ right: "6%", top: "82%", fontSize: "1.6cqw" }}>
                                Enter ⏎
                            </span>
                        )}
                        <ShotPointer x={f === 2 ? 46 : f === 1 ? 46.5 : x} y={f === 1 ? 84.5 : y} click={f <= 1} />
                    </>
                )
            }}
        </Clip>
    )
}
