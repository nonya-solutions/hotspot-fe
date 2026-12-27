import { CSSProperties, FormEvent, ReactNode, useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router"
import { AnimatePresence, MotionConfig, motion, useReducedMotion, type Variants } from "framer-motion"
import {
    ArrowRightIcon,
    ArrowsOutSimpleIcon,
    CaretDownIcon,
    ChartLineUpIcon,
    CheckIcon,
    DeviceMobileIcon,
    EnvelopeSimpleIcon,
    ImageSquareIcon,
    ListIcon,
    MoneyWavyIcon,
    MoonIcon,
    HandCoinsIcon,
    PhoneIcon,
    PlusIcon,
    ReceiptIcon,
    WifiHighIcon,
    StorefrontIcon,
    TicketIcon,
    UsersThreeIcon,
    WalletIcon,
    XIcon,
    type Icon,
} from "@phosphor-icons/react"
import Logo, { LogoMark } from "../components/Logo"
import { useAuthStore } from "../store/auth"
import { useBackToClose } from "../hooks/backClose"
import { useContact } from "../api/platform"
import { bandRange } from "../utils/fees"
import { getCurrency } from "../utils/currency"

/* NonyFi marketing site at "/".

   A clean, light, gallery-style page: white canvas, one oversized centred
   headline, a pill input, topic chips, and a grid of app screenshots
   ("shots") with hover overlays and a lightbox. Always light, whatever
   the visitor's system theme: the page sets data-theme="light" on <html>
   while it is mounted and restores the previous value when the visitor
   moves on to the app.

   Screenshots: drop image files into ui/public/shots/ using the file
   names in SHOTS below (4:3, 1600x1200 recommended). Until a file exists
   the card shows a clean placeholder - see ui/public/shots/README.md.
   The grid is three across and alternates dark, light, dark in every row
   (by position, so filtering keeps the rhythm). A dark card uses a real
   capture from ui/public/shots/dark/<file> when there is one, else the
   light capture run through the dark-theme colour filter (ShotDarkFilter).

   Motion: framer-motion reveals (fade-up on scroll, staggered), all off
   for visitors who ask for reduced motion (MotionConfig "user"). */

/* ---------------------------------------------------------------- tokens -- */

// Fixed light palette (not theme tokens, so dark mode never leaks in).
const C = {
    ink: "#0d0c22",      // headings, primary buttons
    body: "#3d3d4e",     // body copy
    muted: "#6e6d7a",    // secondary text
    line: "#e7e7e9",     // hairlines
    soft: "#f3f3f4",     // chips, placeholders, panels
    accent: "#1e8c78",   // NonyFi teal
    accentSoft: "#e8f4f1",
    amber: "#f5b53f",
    night: "#111318",    // frame behind dark-theme shots (the app's dark paper)
}

/* ---------------------------------------------------------------- motion -- */

const EASE = [0.2, 0.8, 0.2, 1] as const

const fadeUp: Variants = {
    hidden: { opacity: 0, y: 24 },
    show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
}

const stagger = (gap = 0.08, delay = 0): Variants => ({
    hidden: {},
    show: { transition: { staggerChildren: gap, delayChildren: delay } },
})

/** Fades its children up once, when scrolled into view. */
const Reveal = ({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) => (
    <motion.div
        className={className}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
        variants={{ hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE, delay } } }}
    >
        {children}
    </motion.div>
)

const FONT = `"Mona Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`

const NAV = [
    { href: "#shots", label: "Product" },
    { href: "#how", label: "How it works" },
    { href: "#pricing", label: "Pricing" },
    { href: "#faq", label: "FAQ" },
]

/* ----------------------------------------------------------------- shots -- */

type Category = "Dashboard" | "Sales" | "Vouchers" | "Routers" | "Payouts" | "Portal" | "Team"

interface Shot {
    file: string        // ui/public/shots/<file>
    title: string
    category: Category
    blurb: string
    icon: Icon
    badge?: "NEW" | "LIVE"
    tags: string
    /** Set by the grid from the card's position (see the note at the top). */
    dark?: boolean
}

const SHOTS: Shot[] = [
    { file: "dashboard.png", title: "Dashboard overview", category: "Dashboard", icon: ChartLineUpIcon, badge: "LIVE", tags: "Web · Mobile", blurb: "Sales, users online and router health for every hotspot on one screen." },
    { file: "portal-buy.png", title: "Buy with Mobile Money", category: "Portal", icon: DeviceMobileIcon, badge: "NEW", tags: "Captive portal", blurb: "Customers tap a package on the login page, approve on their phone and are online in seconds." },
    { file: "sales.png", title: "Sales & revenue", category: "Sales", icon: StorefrontIcon, tags: "Web", blurb: "Every sale with payer, channel and package, plus daily revenue after commission." },
    { file: "vouchers.png", title: "Voucher batches", category: "Vouchers", icon: TicketIcon, tags: "Web", blurb: "Generate hundreds of codes in one go, in the format and length you choose." },
    { file: "voucher-print.png", title: "Printable vouchers", category: "Vouchers", icon: ReceiptIcon, tags: "PDF", blurb: "Print-ready sheets with big, easy-to-type codes." },
    { file: "router-health.png", title: "Live router health", category: "Routers", icon: WifiHighIcon, badge: "LIVE", tags: "Web · Mobile", blurb: "Users online, traffic, CPU and memory for each MikroTik, refreshed twice a minute." },
    { file: "router-setup.png", title: "One-command router setup", category: "Routers", icon: PlusIcon, tags: "MikroTik", blurb: "Paste one command into your router; NonyFi builds the secure link and hotspot." },
    { file: "payouts.png", title: "Payouts", category: "Payouts", icon: MoneyWavyIcon, tags: "Web", blurb: "Withdraw to MTN, Airtel or a bank. The fee is shown before you confirm." },
    { file: "wallet.png", title: "Wallet & transactions", category: "Payouts", icon: WalletIcon, tags: "Web", blurb: "An append-only ledger of every collection, fee and payout." },
    { file: "portal-login.png", title: "Branded login page", category: "Portal", icon: DeviceMobileIcon, tags: "Captive portal", blurb: "Your business name and prices on every phone that joins your WiFi." },
    { file: "packages.png", title: "Packages & pricing", category: "Sales", icon: ReceiptIcon, tags: "Web", blurb: "Time, data and speed limits per package, priced the way you sell." },
    { file: "team.png", title: "Team & roles", category: "Team", icon: UsersThreeIcon, tags: "Web", blurb: "Agents sell, managers manage, and you keep control of payouts." },
    { file: "collections.png", title: "Agent collections", category: "Team", icon: HandCoinsIcon, badge: "NEW", tags: "Web", blurb: "What each agent sold, what they spent on transport and airtime, and exactly how much to collect." },
]

const CATEGORIES: ("All" | Category)[] = ["All", "Dashboard", "Sales", "Vouchers", "Routers", "Payouts", "Portal", "Team"]

const TOPICS = ["Mobile Money", "Vouchers", "MikroTik", "Payouts", "Captive portal", "Router health"]

const TOPIC_TO_CATEGORY: Record<string, Category> = {
    "Mobile Money": "Portal",
    "Vouchers": "Vouchers",
    "MikroTik": "Routers",
    "Payouts": "Payouts",
    "Captive portal": "Portal",
    "Router health": "Routers",
}

/* ---------------------------------------------------------------- helpers -- */

const useCta = () => {
    const token = useAuthStore(s => s.token)
    return token ? { to: "/app", label: "Open dashboard" } : { to: "/auth/signup", label: "Sign up" }
}

/** Forces the light theme while the marketing site is on screen. */
const useForcedLightTheme = () => {
    useEffect(() => {
        const root = document.documentElement
        const previous = root.getAttribute("data-theme")
        root.setAttribute("data-theme", "light")
        const meta = document.querySelector('meta[name="theme-color"]')
        const previousMeta = meta?.getAttribute("content")
        meta?.setAttribute("content", "#ffffff")

        // Mona Sans for the site only (the app keeps its own font).
        const id = "site-font-mona-sans"
        if (!document.getElementById(id)) {
            const link = document.createElement("link")
            link.id = id
            link.rel = "stylesheet"
            link.href = "https://fonts.googleapis.com/css2?family=Mona+Sans:wght@400..800&display=swap"
            document.head.appendChild(link)
        }
        return () => {
            if (previous === null) root.removeAttribute("data-theme")
            else root.setAttribute("data-theme", previous)
            if (meta && previousMeta) meta.setAttribute("content", previousMeta)
        }
    }, [])
}

const Section = ({ id, children, className = "" }: { id?: string; children: ReactNode; className?: string }) => (
    <section id={id} className={`scroll-mt-24 px-5 sm:px-8 lg:px-12 ${className}`}>
        <div className="mx-auto max-w-[1600px]">{children}</div>
    </section>
)

const PillLink = ({ to, children, variant = "dark", className = "" }: { to: string; children: ReactNode; variant?: "dark" | "outline" | "light" | "accent"; className?: string }) => {
    const styles = {
        dark: { background: C.ink, color: "#fff" },
        outline: { background: "#fff", color: C.ink, boxShadow: `inset 0 0 0 1px ${C.line}` },
        light: { background: C.soft, color: C.ink },
        accent: { background: C.accent, color: "#fff", boxShadow: "0 6px 20px rgba(30,140,120,0.28)" },
    }[variant]
    return (
        <Link
            to={to}
            style={styles}
            className={`group/pill inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition duration-200 hover:-translate-y-0.5 hover:opacity-90 active:translate-y-0 [&_svg]:transition-transform [&:hover_svg]:translate-x-0.5 ${className}`}
        >
            {children}
        </Link>
    )
}

/** Free-account reassurance under sign-up buttons. */
const Perks = ({ className = "", tone = C.muted }: { className?: string; tone?: string }) => (
    <ul className={`flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] font-medium ${className}`} style={{ color: tone }}>
        {["Free to start", "No monthly fee", "Set up in minutes"].map(p => (
            <li key={p} className="flex items-center gap-1.5">
                <CheckIcon size={13} weight="bold" style={{ color: C.accent }} /> {p}
            </li>
        ))}
    </ul>
)

/* -------------------------------------------------------------------- nav -- */

const Nav = () => {
    const token = useAuthStore(s => s.token)
    const [open, setOpen] = useState(false)
    const [scrolled, setScrolled] = useState(false)
    useEffect(() => {
        const on = () => setScrolled(window.scrollY > 8)
        on()
        window.addEventListener("scroll", on, { passive: true })
        return () => window.removeEventListener("scroll", on)
    }, [])
    return (
        <motion.header
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="sticky top-0 z-40 bg-white/90 backdrop-blur-md pt-[env(safe-area-inset-top)] transition-shadow duration-300"
            style={{ boxShadow: scrolled ? `0 1px 0 ${C.line}, 0 8px 24px rgba(13,12,34,0.06)` : `0 1px 0 ${C.line}` }}
        >
            <div className="mx-auto flex h-20 max-w-[1600px] items-center gap-8 px-5 sm:px-8 lg:px-12">
                <Link to="/" aria-label="NonyFi home" className="shrink-0" style={{ color: C.ink }}><Logo size={24} /></Link>

                <nav className="hidden lg:flex items-center gap-7 text-[15px] font-semibold" style={{ color: C.ink }}>
                    {NAV.map(n => (
                        <a key={n.href} href={n.href} className="relative transition hover:opacity-70 after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-full after:origin-left after:scale-x-0 after:rounded-full after:bg-current after:transition-transform after:duration-300 hover:after:scale-x-100">{n.label}</a>
                    ))}
                </nav>

                <div className="ml-auto hidden md:flex items-center gap-2">
                    {token ? (
                        <PillLink to="/app" className="h-11">Open dashboard <ArrowRightIcon size={14} weight="bold" /></PillLink>
                    ) : (
                        <>
                            <Link to="/auth/login" className="px-4 text-[15px] font-semibold transition hover:opacity-60" style={{ color: C.ink }}>Log in</Link>
                            <PillLink to="/auth/signup" variant="accent" className="h-11 px-6">Sign up free <ArrowRightIcon size={14} weight="bold" /></PillLink>
                        </>
                    )}
                </div>

                {/* phones: sign-up stays in the bar, not only in the menu */}
                {!token && (
                    <PillLink to="/auth/signup" variant="accent" className="ml-auto md:hidden h-10 px-4 text-[13px]">Sign up</PillLink>
                )}
                <button
                    className={`${token ? "ml-auto" : "-ml-5"} md:hidden flex h-11 w-11 items-center justify-center rounded-full`}
                    style={{ background: C.soft, color: C.ink }}
                    onClick={() => setOpen(o => !o)}
                    aria-label="Menu"
                    aria-expanded={open}
                >
                    {open ? <XIcon size={18} /> : <ListIcon size={18} />}
                </button>
            </div>

            <AnimatePresence initial={false}>
            {open && (
                <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: EASE }}
                    className="md:hidden overflow-hidden border-t px-5"
                    style={{ borderColor: C.line }}
                >
                    <div className="pb-5 pt-2">
                    {NAV.map(n => (
                        <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="block py-3 text-base font-semibold" style={{ color: C.ink }}>{n.label}</a>
                    ))}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        {token ? (
                            <PillLink to="/app" className="col-span-2">Open dashboard</PillLink>
                        ) : (
                            <>
                                <PillLink to="/auth/login" variant="outline">Log in</PillLink>
                                <PillLink to="/auth/signup" variant="accent">Sign up free</PillLink>
                            </>
                        )}
                    </div>
                    </div>
                </motion.div>
            )}
            </AnimatePresence>
        </motion.header>
    )
}

/* ------------------------------------------------------------------- hero -- */

const Hero = ({ onTopic }: { onTopic: (c: Category) => void }) => {
    const navigate = useNavigate()
    const token = useAuthStore(s => s.token)
    const [email, setEmail] = useState("")

    const submit = (e: FormEvent) => {
        e.preventDefault()
        if (token) return navigate("/app")
        navigate(`/auth/signup${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""}`)
    }

    return (
        <Section className="pt-16 pb-14 sm:pt-24 sm:pb-20">
            <motion.div className="mx-auto max-w-4xl text-center" initial="hidden" animate="show" variants={stagger(0.09, 0.1)}>
                <motion.span variants={fadeUp} className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-semibold" style={{ background: C.accentSoft, color: C.accent }}>
                    <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inset-0 animate-ping rounded-full opacity-60 motion-reduce:hidden" style={{ background: C.accent }} />
                        <span className="relative h-1.5 w-1.5 rounded-full" style={{ background: C.accent }} />
                    </span>
                    Mobile Money on the login page, now live
                </motion.span>
                <motion.h1 variants={fadeUp} className="mt-6 text-[2.6rem] leading-[1.05] sm:text-6xl lg:text-[4.5rem] font-bold tracking-[-0.035em]" style={{ color: C.ink }}>
                    Turn your WiFi into a<br className="hidden sm:block" /> business that <span style={{ color: C.accent }}>runs itself</span>
                </motion.h1>
                <motion.p variants={fadeUp} className="mx-auto mt-6 max-w-2xl text-base sm:text-lg leading-relaxed" style={{ color: C.muted }}>
                    Sell vouchers and Mobile Money access, watch every MikroTik live, and get paid to MTN, Airtel or your bank, all from one place.
                </motion.p>

                <motion.form variants={fadeUp} onSubmit={submit} className="mx-auto mt-10 flex max-w-xl items-center rounded-full bg-white p-1.5 pl-6 transition-shadow duration-300 focus-within:shadow-[0_0_0_2px_#1e8c78,0_12px_36px_rgba(30,140,120,0.16)]" style={{ boxShadow: `0 0 0 1px ${C.line}, 0 8px 30px rgba(13,12,34,0.06)` }}>
                    {token ? (
                        <span className="flex-1 text-left text-[15px]" style={{ color: C.muted }}>You're signed in</span>
                    ) : (
                        <input
                            type="email"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            placeholder="Enter your email"
                            aria-label="Email address"
                            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[#9e9ea7]"
                            style={{ color: C.ink, "--autofill-text": C.ink } as CSSProperties}
                        />
                    )}
                    <button type="submit" className="group flex h-12 shrink-0 items-center gap-2 rounded-full px-6 text-sm font-semibold text-white transition hover:opacity-90" style={{ background: C.accent }}>
                        {token ? "Open dashboard" : "Create free account"} <ArrowRightIcon size={14} weight="bold" className="transition-transform group-hover:translate-x-0.5" />
                    </button>
                </motion.form>

                {!token && (
                    <motion.div variants={fadeUp} className="mt-4 flex flex-col items-center gap-3">
                        <Perks />
                        <p className="text-sm" style={{ color: C.muted }}>
                            Prefer Google?{" "}
                            <Link to="/auth/signup" className="font-semibold underline decoration-2 underline-offset-4" style={{ color: C.accent }}>Sign up in one tap</Link>
                            {" "}· Have an account?{" "}
                            <Link to="/auth/login" className="font-semibold hover:opacity-70" style={{ color: C.ink }}>Log in</Link>
                        </p>
                    </motion.div>
                )}

                <motion.div variants={fadeUp} className="mt-8 flex flex-wrap items-center justify-center gap-2 text-sm">
                    <span className="mr-1 font-medium" style={{ color: C.muted }}>Popular:</span>
                    {TOPICS.map(t => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => onTopic(TOPIC_TO_CATEGORY[t])}
                            className="rounded-full bg-[#f3f3f4] px-3.5 py-1.5 font-medium text-[#3d3d4e] transition duration-200 hover:-translate-y-0.5 hover:bg-[#e8f4f1] hover:text-[#1e8c78]"
                        >
                            {t}
                        </button>
                    ))}
                </motion.div>
            </motion.div>
        </Section>
    )
}

/* ------------------------------------------------------------ shot cards -- */

/** Screenshot, or a clean placeholder until the file exists. */
/* Light capture -> the app's dark theme, without the hue shift of CSS
   invert + hue-rotate (that turned teal and orange bars purple). The
   matrix flips only lightness (each channel moves by 1 - 2 x luma, so hue
   and saturation stay put), then maps white to the dark theme's paper
   (#111318) and black to its text colour (#cfd6e0). Rendered once. */
const SHOT_DARK_MATRIX = "0.4283 -1.0658 -0.1076 0 0.8118  -0.3252 -0.3291 -0.1104 0 0.8392  -0.3335 -1.1219 0.6711 0 0.8784  0 0 0 1 0"

const ShotDarkFilter = () => (
    <svg aria-hidden width="0" height="0" className="absolute">
        <filter id="shot-dark" colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={SHOT_DARK_MATRIX} />
        </filter>
    </svg>
)

const ShotImage = ({ shot, large = false }: { shot: Shot; large?: boolean }) => {
    const [missing, setMissing] = useState(false)
    // dark shots: real capture in /shots/dark/ first, else the light one through the dark-theme filter
    const [darkFile, setDarkFile] = useState(!!shot.dark)
    const Icon = shot.icon
    if (missing) {
        return (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center" style={{ background: C.soft }}>
                {/* faint app chrome so placeholders still read as screens */}
                <div aria-hidden className="absolute left-4 right-4 top-4 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#dcdce0]" />
                    <span className="h-2 w-2 rounded-full bg-[#dcdce0]" />
                    <span className="h-2 w-2 rounded-full bg-[#dcdce0]" />
                    <span className="ml-3 h-2 flex-1 max-w-[40%] rounded-full bg-[#e6e6e9]" />
                </div>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white" style={{ color: C.accent }}>
                    <Icon size={24} weight="duotone" />
                </span>
                <div>
                    <p className={`${large ? "text-base" : "text-[13px]"} font-semibold`} style={{ color: C.ink }}>{shot.title}</p>
                    <p className="mt-1 flex items-center justify-center gap-1 text-[11px]" style={{ color: C.muted }}>
                        <ImageSquareIcon size={12} /> /shots/{shot.file} · 1600 × 1200
                    </p>
                </div>
            </div>
        )
    }
    const simulatedDark = shot.dark && !darkFile
    return (
        <img
            key={darkFile ? "dark" : "light"}
            src={darkFile ? `/shots/dark/${shot.file}` : `/shots/${shot.file}`}
            alt={`${shot.title}: ${shot.blurb}`}
            loading="lazy"
            onError={() => (darkFile ? setDarkFile(false) : setMissing(true))}
            className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            style={simulatedDark ? { filter: "url(#shot-dark)" } : undefined}
        />
    )
}

const ShotCard = ({ shot, onOpen, index }: { shot: Shot; onOpen: () => void; index: number }) => {
    const Icon = shot.icon
    return (
        <motion.article
            layout
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.55, ease: EASE, delay: (index % 4) * 0.07 }}
        >
            <button
                type="button"
                onClick={onOpen}
                className={`group relative block w-full overflow-hidden rounded-xl text-left aspect-[4/3] transition duration-300 hover:-translate-y-1 ${shot.dark
                    ? "ring-1 ring-white/5 hover:shadow-[0_18px_40px_rgba(13,12,34,0.22)]"
                    // light cards: a faint hairline and soft shadow so they lift off the white page
                    : "ring-1 ring-[#e7e7e9] shadow-[0_1px_2px_rgba(13,12,34,0.05),0_10px_28px_rgba(13,12,34,0.08)] hover:shadow-[0_18px_40px_rgba(13,12,34,0.14)]"}`}
                style={{ background: shot.dark ? C.night : C.soft }}
                aria-label={`View ${shot.title}`}
            >
                <ShotImage shot={shot} />
                {shot.dark && (
                    <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                        <MoonIcon size={11} weight="fill" /> Dark mode
                    </span>
                )}
                {/* hover overlay (flat, no gradient): title + expand */}
                <div className="absolute inset-0 flex items-end bg-black/35 p-4 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <p className="flex-1 truncate pr-3 text-[15px] font-semibold text-white">{shot.title}</p>
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white" style={{ color: C.ink }}>
                        <ArrowsOutSimpleIcon size={16} weight="bold" />
                    </span>
                </div>
            </button>
            <div className="mt-3 flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ background: C.accentSoft, color: C.accent }}>
                    <Icon size={13} weight="fill" />
                </span>
                <span className="truncate text-sm font-semibold" style={{ color: C.ink }}>{shot.category}</span>
                {shot.badge && (
                    <span className="rounded px-1.5 py-px text-[10px] font-bold tracking-wide text-white" style={{ background: shot.badge === "NEW" ? C.accent : "#c5c5cc" }}>
                        {shot.badge}
                    </span>
                )}
                <span className="ml-auto truncate text-xs" style={{ color: C.muted }}>{shot.tags}</span>
            </div>
        </motion.article>
    )
}

const Lightbox = ({ shot, onClose, onStep }: { shot: Shot; onClose: () => void; onStep: (d: 1 | -1) => void }) => {
    useBackToClose(true, onClose)
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose()
            if (e.key === "ArrowRight") onStep(1)
            if (e.key === "ArrowLeft") onStep(-1)
        }
        document.addEventListener("keydown", onKey)
        const overflow = document.body.style.overflow
        document.body.style.overflow = "hidden"
        return () => {
            document.removeEventListener("keydown", onKey)
            document.body.style.overflow = overflow
        }
    }, [onClose, onStep])
    const cta = useCta()
    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 overflow-y-auto bg-black/60"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label={shot.title}
        >
            <button type="button" onClick={onClose} aria-label="Close" className="fixed right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25">
                <XIcon size={18} />
            </button>
            <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                transition={{ duration: 0.35, ease: EASE }}
                className="mx-auto mt-10 mb-10 w-[min(1100px,calc(100%-2rem))] rounded-2xl bg-white p-5 sm:p-10"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h3 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: C.ink }}>{shot.title}</h3>
                        <p className="mt-1 text-sm" style={{ color: C.muted }}>{shot.category} · {shot.tags}</p>
                    </div>
                    <div className="flex gap-2">
                        <button type="button" onClick={() => onStep(-1)} className="h-11 rounded-full px-5 text-sm font-semibold" style={{ background: C.soft, color: C.ink }}>Previous</button>
                        <button type="button" onClick={() => onStep(1)} className="h-11 rounded-full px-5 text-sm font-semibold" style={{ background: C.soft, color: C.ink }}>Next</button>
                    </div>
                </div>
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={`${shot.file}-${shot.dark ? "d" : "l"}`}
                        initial={{ opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -24 }}
                        transition={{ duration: 0.25, ease: EASE }}
                        className="relative mt-6 overflow-hidden rounded-xl aspect-[4/3]"
                        style={{ background: shot.dark ? C.night : C.soft }}
                    >
                        <ShotImage shot={shot} large />
                    </motion.div>
                </AnimatePresence>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                    <p className="max-w-2xl text-base leading-relaxed" style={{ color: C.body }}>{shot.blurb}</p>
                    <PillLink to={cta.to} variant={cta.label === "Sign up" ? "accent" : "dark"}>{cta.label === "Sign up" ? "Sign up free" : cta.label} <ArrowRightIcon size={14} weight="bold" /></PillLink>
                </div>
            </motion.div>
        </motion.div>
    )
}

const Shots = ({ category, setCategory }: { category: "All" | Category; setCategory: (c: "All" | Category) => void }) => {
    const [openIndex, setOpenIndex] = useState<number | null>(null)
    const [sortOpen, setSortOpen] = useState(false)
    const [sort, setSort] = useState<"Popular" | "Newest">("Popular")

    const visible = useMemo(() => {
        const list = category === "All" ? SHOTS : SHOTS.filter(s => s.category === category)
        const sorted = sort === "Newest" ? [...list].sort((a, b) => (b.badge === "NEW" ? 1 : 0) - (a.badge === "NEW" ? 1 : 0)) : list
        // dark, light, dark across each row of three
        return sorted.map((s, i) => ({ ...s, dark: i % 3 !== 1 }))
    }, [category, sort])

    const step = (d: 1 | -1) => setOpenIndex(i => (i === null ? i : (i + d + visible.length) % visible.length))

    return (
        <Section id="shots" className="pb-24">
            {/* filter bar */}
            <div className="flex flex-wrap items-center gap-4 pb-8">
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setSortOpen(o => !o)}
                        className="flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
                        style={{ boxShadow: `inset 0 0 0 1px ${C.line}`, color: C.ink }}
                        aria-expanded={sortOpen}
                    >
                        {sort} <CaretDownIcon size={12} weight="bold" />
                    </button>
                    {sortOpen && (
                        <div className="absolute left-0 top-12 z-20 w-40 rounded-xl bg-white p-1.5" style={{ boxShadow: `0 0 0 1px ${C.line}, 0 12px 32px rgba(13,12,34,0.1)` }}>
                            {(["Popular", "Newest"] as const).map(s => (
                                <button key={s} type="button" onClick={() => { setSort(s); setSortOpen(false) }} className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-[#f3f3f4]" style={{ color: C.ink }}>
                                    {s}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="order-3 w-full lg:order-none lg:w-auto lg:flex-1 overflow-x-auto [scrollbar-width:none]">
                    <div className="flex items-center gap-1 lg:justify-center">
                        {CATEGORIES.map(c => (
                            <button
                                key={c}
                                type="button"
                                onClick={() => setCategory(c)}
                                className="relative h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors"
                                style={{ color: category === c ? C.ink : C.muted }}
                            >
                                {category === c && (
                                    <motion.span layoutId="shot-category" className="absolute inset-0 rounded-full" style={{ background: C.soft }} transition={{ type: "spring", stiffness: 420, damping: 34 }} />
                                )}
                                <span className="relative">{c}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <a href="#how" className="ml-auto flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold" style={{ boxShadow: `inset 0 0 0 1px ${C.line}`, color: C.ink }}>
                    How it works
                </a>
            </div>

            {/* grid */}
            <motion.div layout className="grid gap-x-9 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                <AnimatePresence>
                    {visible.map((s, i) => <ShotCard key={`${s.file}-${s.dark ? "d" : "l"}`} index={i} shot={s} onOpen={() => setOpenIndex(i)} />)}
                </AnimatePresence>
            </motion.div>

            <AnimatePresence>
                {openIndex !== null && visible[openIndex] && (
                    <Lightbox shot={visible[openIndex]} onClose={() => setOpenIndex(null)} onStep={step} />
                )}
            </AnimatePresence>
        </Section>
    )
}

/* ------------------------------------------------------------ how it works -- */

const STEPS = [
    { title: "Create your account", body: "Sign up with your email or Google. It takes a minute." },
    { title: "Connect your router", body: "Paste one command into your MikroTik. NonyFi sets up the secure link and the hotspot." },
    { title: "Start selling", body: "Add packages, print vouchers or let customers pay with Mobile Money on the login page." },
]

const SectionTitle = ({ title, intro }: { title: string; intro?: string }) => (
    <Reveal className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl sm:text-5xl font-bold tracking-[-0.03em]" style={{ color: C.ink }}>{title}</h2>
        {intro && <p className="mt-4 text-base sm:text-lg" style={{ color: C.muted }}>{intro}</p>}
    </Reveal>
)

const HowItWorks = () => (
    <Section id="how" className="py-24" >
        <SectionTitle title="Live in three steps" intro="No hardware to buy, no contracts. If you have a MikroTik, you can sell today." />
        <motion.div
            className="mx-auto mt-14 grid max-w-6xl gap-6 md:grid-cols-3"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-80px" }}
            variants={stagger(0.12)}
        >
            {STEPS.map((s, i) => (
                <motion.div
                    key={s.title}
                    variants={fadeUp}
                    className="group rounded-2xl p-8 transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(13,12,34,0.08)]"
                    style={{ background: i === 0 ? C.ink : C.soft }}
                >
                    <span
                        className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold transition-transform duration-300 group-hover:scale-110"
                        style={i === 0 ? { background: C.accent, color: "#fff" } : { background: C.ink, color: "#fff" }}
                    >
                        {i + 1}
                    </span>
                    <h3 className="mt-6 text-xl font-bold tracking-tight" style={{ color: i === 0 ? "#fff" : C.ink }}>{s.title}</h3>
                    <p className="mt-2 leading-relaxed" style={{ color: i === 0 ? "rgba(255,255,255,0.7)" : C.muted }}>{s.body}</p>
                    {i === 0 && (
                        <Link to="/auth/signup" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold transition hover:gap-2.5" style={{ color: "#7fd8c6" }}>
                            Create your account <ArrowRightIcon size={13} weight="bold" />
                        </Link>
                    )}
                </motion.div>
            ))}
        </motion.div>
    </Section>
)

/* ---------------------------------------------------------------- pricing -- */

const ugx = (v?: string) => `${getCurrency()} ${Number(v || 0).toLocaleString()}`

const Pricing = () => {
    const c = useContact().data
    const cta = useCta()
    const pct = c?.["payments.commissionPercent"] || "10"
    const reduceMotion = useReducedMotion()
    const mm = c?.["disbursements.mobileMoneyFeePercent"]
    const rows = [
        ["Monthly fee", "None"],
        ["Setup fee", "None"],
        ["Mobile Money payout", mm ? `${mm}% of the amount` : bandRange(c?.["disbursements.mobileMoneyFeeBands"]) || "By amount"],
        ["Bank payout", ugx(c?.["disbursements.bankTransferFee"] || "5000")],
        ["Minimum payout", ugx(c?.["disbursements.minimumAmount"] || "1000")],
        ["Maximum payout", ugx(c?.["disbursements.maximumAmount"] || "10000000")],
    ]
    return (
        <Section id="pricing" className="py-24">
            <SectionTitle title="You only pay when you sell" intro="No subscriptions. NonyFi keeps a small share of each sale; the rest goes to your wallet." />
            <Reveal className="mx-auto mt-14 grid max-w-6xl items-stretch gap-6 lg:grid-cols-[1.1fr_1fr]">
                <div className="flex flex-col justify-between gap-10 rounded-2xl p-8 sm:p-12" style={{ background: C.ink }}>
                    <p className="text-sm font-semibold uppercase tracking-[0.16em] text-white/60">Platform commission</p>
                    {/* The photo shows through the digits and drifts slowly
                        (still for visitors who ask for reduced motion). */}
                    <motion.p
                        animate={reduceMotion ? undefined : { backgroundPosition: ["30% 35%", "70% 65%"] }}
                        transition={{ duration: 16, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
                        className="bg-clip-text text-[7rem] sm:text-[10rem] font-bold leading-[0.85] tracking-[-0.06em] text-transparent"
                        style={{ backgroundImage: "url(/auth/login.jpg)", backgroundSize: "180%", backgroundPosition: "30% 35%", WebkitBackgroundClip: "text" }}
                    >
                        {pct}%
                    </motion.p>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <p className="text-lg text-white/80">of each sale. Nothing to pay to get started.</p>
                        <PillLink to={cta.to} variant={cta.label === "Sign up" ? "accent" : "light"}>
                            {cta.label === "Sign up" ? "Sign up and start selling" : cta.label} <ArrowRightIcon size={14} weight="bold" />
                        </PillLink>
                    </div>
                </div>
                <div className="rounded-2xl p-2" style={{ boxShadow: `inset 0 0 0 1px ${C.line}` }}>
                    {rows.map(([k, v], i) => (
                        <div key={k} className="flex items-center justify-between gap-4 px-6 py-5" style={i ? { boxShadow: `0 -1px 0 ${C.line}` } : undefined}>
                            <span style={{ color: C.muted }}>{k}</span>
                            <span className="text-right text-lg font-semibold" style={{ color: C.ink }}>{v}</span>
                        </div>
                    ))}
                    <p className="px-6 pb-4 pt-2 text-sm" style={{ color: C.muted }}>Fees are always shown in your dashboard before you confirm a payout.</p>
                </div>
            </Reveal>
        </Section>
    )
}

/* -------------------------------------------------------------------- FAQ -- */

const FAQS = [
    { q: "Which routers does NonyFi work with?", a: "MikroTik routers running RouterOS. You connect each one by pasting a single command; add as many routers as you run." },
    { q: "How do my customers pay?", a: "With a printed voucher code, or with MTN or Airtel Mobile Money right on the WiFi login page. Paid codes go onto your router automatically and the customer is connected." },
    { q: "When do I get my money?", a: "Sales go into your NonyFi wallet. Withdraw to Mobile Money or a bank whenever you like; the fee is shown before you confirm." },
    { q: "Is my router safe?", a: "Routers talk to NonyFi over an encrypted VPN with a dedicated account. Remote access stays closed unless you open it." },
    { q: "What if my router loses internet?", a: "Vouchers already on the router keep working. Sales and stats pick up again once it's back online." },
    { q: "Can my staff use it?", a: "Yes. Add team members with roles, so agents can sell while you keep control of payouts and settings." },
]

const Faq = () => {
    const [open, setOpen] = useState<number | null>(0)
    return (
        <Section id="faq" className="py-24">
            <SectionTitle title="Questions, answered" intro="Anything else? Use the help form on the sign-in page and we'll get back to you." />
            <Reveal className="mx-auto mt-12 max-w-3xl">
                {FAQS.map((f, i) => (
                    <div key={f.q} style={{ boxShadow: `0 1px 0 ${C.line}` }}>
                        <button
                            type="button"
                            onClick={() => setOpen(open === i ? null : i)}
                            className="flex w-full items-center justify-between gap-6 py-6 text-left text-base sm:text-lg font-semibold"
                            style={{ color: C.ink }}
                            aria-expanded={open === i}
                        >
                            {f.q}
                            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition duration-300 ${open === i ? "rotate-45" : ""}`} style={open === i ? { background: C.ink, color: "#fff" } : { background: C.soft }}>
                                <PlusIcon size={14} weight="bold" />
                            </span>
                        </button>
                        <AnimatePresence initial={false}>
                            {open === i && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={{ duration: 0.3, ease: EASE }}
                                    className="overflow-hidden"
                                >
                                    <p className="-mt-2 pb-6 pr-14 leading-relaxed" style={{ color: C.muted }}>{f.a}</p>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                ))}
            </Reveal>
        </Section>
    )
}

/* ------------------------------------------------------------- CTA + foot -- */

const Cta = () => {
    const cta = useCta()
    return (
        <Section id="signup" className="pb-24">
            <Reveal>
                <div className="rounded-3xl px-6 py-20 text-center sm:py-24" style={{ background: C.ink }}>
                    <motion.div
                        className="mx-auto w-fit rounded-2xl bg-white p-3"
                        animate={{ y: [0, -6, 0] }}
                        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                    >
                        <LogoMark size={40} />
                    </motion.div>
                    <h2 className="mx-auto mt-7 max-w-2xl text-3xl sm:text-5xl font-bold tracking-[-0.03em] text-white">
                        Ready when your WiFi is
                    </h2>
                    <p className="mx-auto mt-4 max-w-md text-lg text-white/70">
                        Create your account, connect a router and make your first sale today.
                    </p>
                    <div className="mt-9 flex flex-wrap justify-center gap-3">
                        <PillLink to={cta.to} variant="accent" className="h-14 px-8 text-base">
                            {cta.label === "Sign up" ? "Create my free account" : cta.label} <ArrowRightIcon size={16} weight="bold" />
                        </PillLink>
                        {cta.label === "Sign up" && <PillLink to="/auth/login" variant="light" className="h-14 px-8 text-base">Log in</PillLink>}
                    </div>
                    {cta.label === "Sign up" && <Perks className="mt-6" tone="rgba(255,255,255,0.7)" />}
                </div>
            </Reveal>
        </Section>
    )
}

const Footer = () => {
    const c = useContact().data
    const email = c?.["contact.supportEmail"]
    const phone = c?.["contact.supportPhone"]
    const company = c?.["legal.companyName"] || "Nonya"
    return (
        <footer className="px-5 sm:px-8 lg:px-12 pt-14 pb-10" style={{ color: C.ink }}>
            <div className="mx-auto max-w-[1600px]">
                <div className="flex flex-col items-center gap-8 lg:flex-row lg:justify-between">
                    <Link to="/" aria-label="NonyFi home"><Logo size={24} /></Link>
                    <nav className="flex flex-wrap justify-center gap-x-8 gap-y-3 text-[15px] font-semibold">
                        {NAV.map(n => <a key={n.href} href={n.href} className="hover:opacity-60">{n.label}</a>)}
                        <Link to="/auth/login" className="hover:opacity-60">Log in</Link>
                    </nav>
                    <div className="flex items-center gap-3">
                        {email && (
                            <a href={`mailto:${email}`} aria-label={`Email ${email}`} className="flex h-10 w-10 items-center justify-center rounded-full hover:opacity-70" style={{ background: C.soft }}>
                                <EnvelopeSimpleIcon size={18} />
                            </a>
                        )}
                        {phone && (
                            <a href={`tel:${phone.replace(/\s/g, "")}`} aria-label={`Call ${phone}`} className="flex h-10 w-10 items-center justify-center rounded-full hover:opacity-70" style={{ background: C.soft }}>
                                <PhoneIcon size={18} />
                            </a>
                        )}
                    </div>
                </div>
                <div className="mt-12 flex flex-col items-center gap-4 text-sm sm:flex-row sm:justify-between" style={{ color: C.muted }}>
                    <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
                        <span>© {new Date().getFullYear()} {company}</span>
                        <Link to="/terms" className="hover:opacity-70">Terms</Link>
                        <Link to="/privacy" className="hover:opacity-70">Privacy</Link>
                    </div>
                    <p>WiFi hotspot sales, monitoring and payouts in one place.</p>
                </div>
            </div>
        </footer>
    )
}

/* ------------------------------------------------------- floating sign-up -- */

/** After the hero scrolls away, a sign-up pill floats at the bottom until
    the closing sign-up block (#signup) comes into view. Signed-out only. */
const FloatingSignup = () => {
    const token = useAuthStore(s => s.token)
    const [show, setShow] = useState(false)
    useEffect(() => {
        if (token) return
        let pastHero = false
        let atEnd = false
        const update = () => setShow(pastHero && !atEnd)
        const onScroll = () => { pastHero = window.scrollY > 560; update() }
        const end = document.getElementById("signup")
        const io = end ? new IntersectionObserver(([e]) => { atEnd = e.isIntersecting || e.boundingClientRect.top < 0; update() }) : null
        if (end) io?.observe(end)
        onScroll()
        window.addEventListener("scroll", onScroll, { passive: true })
        return () => { window.removeEventListener("scroll", onScroll); io?.disconnect() }
    }, [token])
    if (token) return null
    return (
        <AnimatePresence>
            {show && (
                <motion.div
                    initial={{ y: 96, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 96, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
                >
                    <div className="flex w-full max-w-md items-center gap-3 rounded-full bg-[#0d0c22]/95 p-1.5 pl-5 shadow-[0_16px_40px_rgba(13,12,34,0.3)] backdrop-blur-md">
                        <p className="min-w-0 flex-1 truncate text-sm font-medium text-white">
                            Start selling WiFi <span className="hidden sm:inline text-white/60">· free to start</span>
                        </p>
                        <PillLink to="/auth/signup" variant="accent" className="h-11 shrink-0 px-5">Sign up free <ArrowRightIcon size={14} weight="bold" /></PillLink>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    )
}

/* ------------------------------------------------------------------- page -- */

const Landing = () => {
    useForcedLightTheme()
    const [category, setCategory] = useState<"All" | Category>("All")
    const jumpTo = (c: Category) => {
        setCategory(c)
        document.getElementById("shots")?.scrollIntoView({ behavior: "smooth", block: "start" })
    }
    return (
        <MotionConfig reducedMotion="user">
        <div className="min-h-dvh bg-white antialiased" style={{ fontFamily: FONT, color: C.body, colorScheme: "light" }}>
            <ShotDarkFilter />
            <Nav />
            <main>
                <Hero onTopic={jumpTo} />
                <Shots category={category} setCategory={setCategory} />
                <div style={{ background: "#fafafb" }}>
                    <HowItWorks />
                </div>
                <Pricing />
                <Faq />
                <Cta />
            </main>
            <Footer />
            <FloatingSignup />
        </div>
        </MotionConfig>
    )
}

export default Landing
