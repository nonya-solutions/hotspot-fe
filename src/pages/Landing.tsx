import { ReactNode, useState } from "react"
import { Link } from "react-router"
import { MotionConfig, motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion"
import {
    ArrowRightIcon,
    ArrowUpRightIcon,
    CaretDownIcon,
    ChartLineUpIcon,
    DeviceMobileIcon,
    ListIcon,
    LockKeyIcon,
    MoneyWavyIcon,
    ReceiptIcon,
    UsersThreeIcon,
    XIcon,
} from "@phosphor-icons/react"
import Logo from "../components/Logo"
import { useAuthStore } from "../store/auth"
import { useContact } from "../api/platform"
import { bandRange } from "../utils/fees"

/* NonyFi marketing site at "/".
   Kept deliberately simple and professional: a soft teal glow, one arched
   photo in the hero, solid colours (no gradient text), filled cards and
   no borders. Prices and contacts come from the platform settings. */

const NAV = [
    { href: "#features", label: "Features" },
    { href: "#how", label: "How it works" },
    { href: "#pricing", label: "Pricing" },
    { href: "#faq", label: "FAQ" },
]

// Apple-like motion: slow ease-out, a small rise and a soft un-blur.
const EASE = [0.22, 1, 0.36, 1] as const

const reveal = {
    initial: { opacity: 0, y: 28, filter: "blur(6px)" },
    whileInView: { opacity: 1, y: 0, filter: "blur(0px)" },
    viewport: { once: true, margin: "-80px" },
    transition: { duration: 0.9, ease: EASE },
}

const heroList = {
    hidden: {},
    show: { transition: { staggerChildren: 0.12, delayChildren: 0.1 } },
}
const heroItem = {
    hidden: { opacity: 0, y: 24, filter: "blur(8px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 1, ease: EASE } },
}

const useCta = () => {
    const token = useAuthStore(s => s.token)
    return token ? { to: "/app", label: "Open dashboard" } : { to: "/auth/signup", label: "Start selling WiFi" }
}

/* --------------------------------- stage ---------------------------------- */

const Aurora = () => (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-[10%] left-1/2 w-3/4 aspect-[16/10] -translate-x-1/2 rounded-full bg-[#1e8c78]/25 blur-[120px]" />
        <div className="absolute top-[12%] -left-[10%] w-2/5 aspect-[4/3] rounded-full bg-[#34c3a2]/12 blur-[120px]" />
        <div className="absolute top-[18%] -right-[8%] w-1/3 aspect-square rounded-full bg-[#f5b53f]/8 blur-[120px]" />
    </div>
)

/* ----------------------------------- nav ---------------------------------- */

const Nav = () => {
    const token = useAuthStore(s => s.token)
    const [open, setOpen] = useState(false)
    // The bar firms up once the page has scrolled.
    const { scrollY } = useScroll()
    const [scrolled, setScrolled] = useState(false)
    useMotionValueEvent(scrollY, "change", v => setScrolled(v > 24))
    return (
        <motion.header
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE }}
            className="sticky top-3 z-40 px-3"
        >
            <div className={`mx-auto flex h-14 max-w-5xl items-center justify-between rounded-full pl-5 pr-2 backdrop-blur-2xl backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors duration-500 ${scrolled ? "bg-paper/85" : "bg-paper/40"}`}>
                <Link to="/" aria-label="NonyFi home"><Logo size={22} /></Link>

                <nav className="hidden md:flex items-center gap-1 text-sm">
                    {NAV.map(n => (
                        <a key={n.href} href={n.href} className="rounded-full px-3.5 py-2 text-text/75 transition hover:bg-text/[0.06] hover:text-text">{n.label}</a>
                    ))}
                </nav>

                <div className="hidden md:flex items-center gap-1">
                    {token ? (
                        <Link to="/app" className="flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white transition hover:brightness-110">
                            Open dashboard <ArrowRightIcon size={14} weight="bold" />
                        </Link>
                    ) : (
                        <>
                            <Link to="/auth/login" className="flex h-10 items-center rounded-full px-4 text-sm font-medium text-text/80 transition hover:text-text">Sign in</Link>
                            <Link to="/auth/signup" className="flex h-10 items-center rounded-full bg-text px-5 text-sm font-semibold text-paper transition hover:opacity-90">Get started</Link>
                        </>
                    )}
                </div>

                <button className="md:hidden h-10 w-10 flex items-center justify-center rounded-full bg-text/[0.06]" onClick={() => setOpen(o => !o)} aria-label="Menu">
                    {open ? <XIcon size={18} /> : <ListIcon size={18} />}
                </button>
            </div>

            {open && (
                <div className="md:hidden mx-auto mt-2 flex max-w-5xl flex-col gap-1 rounded-3xl bg-paper/90 p-2 backdrop-blur-2xl">
                    {NAV.map(n => (
                        <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-2xl px-4 py-3 text-sm hover:bg-text/5">{n.label}</a>
                    ))}
                    <div className="mt-1 grid grid-cols-2 gap-2">
                        {token ? (
                            <Link to="/app" className="col-span-2 flex h-11 items-center justify-center rounded-2xl bg-primary text-sm font-semibold text-white">Open dashboard</Link>
                        ) : (
                            <>
                                <Link to="/auth/login" className="flex h-11 items-center justify-center rounded-2xl bg-pale text-sm font-medium">Sign in</Link>
                                <Link to="/auth/signup" className="flex h-11 items-center justify-center rounded-2xl bg-primary text-sm font-semibold text-white">Get started</Link>
                            </>
                        )}
                    </div>
                </div>
            )}
        </motion.header>
    )
}

/* ---------------------------------- hero ---------------------------------- */

const Chip = ({ label, value, className, delay = 0 }: { label: string; value: string; className: string; delay?: number }) => (
    <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1, y: [0, -6, 0] }}
        transition={{
            opacity: { duration: 0.9, delay: 0.7 + delay, ease: EASE },
            scale: { duration: 0.9, delay: 0.7 + delay, ease: EASE },
            y: { duration: 6, delay: 1.6 + delay, repeat: Infinity, ease: "easeInOut" },
        }}
        className={`absolute z-10 rounded-2xl bg-white/[0.14] px-4 py-3 text-white backdrop-blur-2xl backdrop-saturate-[1.8] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] ${className}`}
    >
        <p className="text-[10px] uppercase tracking-[0.14em] text-white/80">{label}</p>
        <p className="mt-0.5 text-base sm:text-lg font-semibold">{value}</p>
    </motion.div>
)

const Hero = () => {
    const cta = useCta()
    const { scrollY } = useScroll()
    const drift = useTransform(scrollY, [0, 700], [0, -70])
    return (
        <section className="relative px-5 pt-16 sm:pt-24">
            <motion.div variants={heroList} initial="hidden" animate="show" className="relative mx-auto max-w-4xl text-center">
                <motion.p variants={heroItem} className="text-xs sm:text-sm font-medium uppercase tracking-[0.28em] text-primary">WiFi, made into a business</motion.p>
                <h1 className="mt-5 text-[2.8rem] leading-[0.95] sm:text-7xl lg:text-[5.5rem] font-semibold tracking-[-0.04em] text-text">
                    <motion.span variants={heroItem} className="block">Sell every byte.</motion.span>
                    <motion.span variants={heroItem} className="block text-primary">Run the business.</motion.span>
                </h1>
                <motion.p variants={heroItem} className="mx-auto mt-6 max-w-xl text-base sm:text-lg leading-relaxed text-text/75">
                    Vouchers and Mobile Money sales, live router health and payouts to MTN, Airtel or your bank card,
                    all from one place.
                </motion.p>
                <motion.div variants={heroItem} className="mt-9 flex flex-wrap justify-center gap-3">
                    <Link to={cta.to} className="group flex h-12 items-center gap-2 rounded-full bg-primary px-7 font-semibold text-white transition hover:brightness-110">
                        {cta.label}
                        <ArrowRightIcon size={16} weight="bold" className="transition group-hover:translate-x-0.5" />
                    </Link>
                    <a href="#how" className="flex h-12 items-center rounded-full bg-text/[0.07] px-7 font-medium text-text transition hover:bg-text/[0.12]">
                        How it works
                    </a>
                </motion.div>
            </motion.div>

            {/* Arch window */}
            <div className="relative mx-auto mt-16 sm:mt-20 max-w-5xl">
                <motion.div
                    initial={{ opacity: 0, y: 40 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 1.1, delay: 0.35, ease: EASE }}
                    className="relative mx-auto w-3/4 sm:w-1/2 aspect-[4/5] overflow-hidden rounded-t-full bg-[#07080b]"
                >
                    <motion.div
                        aria-hidden
                        initial={{ scale: 1.12 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 2.2, delay: 0.35, ease: EASE }}
                        style={{ y: drift, backgroundImage: "url(/auth/signup.jpg)" }}
                        className="absolute -inset-x-0 -top-[6%] -bottom-[14%] bg-cover bg-center"
                    />
                    <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-[#1e8c78]/25 via-transparent to-[#07080b]/80" />
                </motion.div>

                <Chip label="Sales today" value="UGX 184,000" className="left-0 sm:left-[8%] top-[40%]" />
                <Chip label="Routers online" value="3 of 3" className="right-0 sm:right-[8%] top-[20%]" delay={0.25} />
                <span className="absolute left-1/2 bottom-6 z-10 -translate-x-1/2 rounded-full bg-white/[0.12] px-3 py-1 text-[11px] text-white/85 backdrop-blur-xl">
                    Example dashboard figures
                </span>
            </div>
        </section>
    )
}

/* -------------------------------- features -------------------------------- */

const Heading = ({ eyebrow, title, intro }: { eyebrow: string; title: ReactNode; intro?: ReactNode }) => (
    <motion.div {...reveal} className="max-w-2xl">
        <p className="text-xs font-medium uppercase tracking-[0.28em] text-primary">{eyebrow}</p>
        <h2 className="mt-3 text-4xl sm:text-5xl font-semibold tracking-[-0.03em] text-text">{title}</h2>
        {intro && <p className="mt-4 text-base sm:text-lg text-text/75">{intro}</p>}
    </motion.div>
)

const FEATURES = [
    { icon: ReceiptIcon, title: "Vouchers and Mobile Money", body: "Print voucher batches or let customers pay with MTN and Airtel. Paid codes go straight onto your router." },
    { icon: ChartLineUpIcon, title: "Live router health", body: "Users online, traffic, CPU and memory for every router, checked twice a minute." },
    { icon: MoneyWavyIcon, title: "Payouts on your terms", body: "Withdraw to Mobile Money or a bank card. The fee is shown before you confirm." },
    { icon: LockKeyIcon, title: "Secure by default", body: "Routers connect over an encrypted VPN. Remote access stays closed until you open it." },
    { icon: UsersThreeIcon, title: "Your whole team", body: "Add staff and agents with roles, so everyone sees just what they need." },
    { icon: DeviceMobileIcon, title: "Install it like an app", body: "Add NonyFi to your home screen and run your hotspots from anywhere." },
]

const Features = () => (
    <section id="features" className="scroll-mt-24 px-5 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl">
            <Heading eyebrow="Features" title={<>One screen.<br />Every hotspot.</>} intro="From the first voucher to the payout, without spreadsheets or logging into each router." />

            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {FEATURES.map(({ icon: Icon, title, body }, i) => (
                    <motion.div key={title} {...reveal} transition={{ ...reveal.transition, delay: (i % 3) * 0.06 }} className="rounded-3xl bg-pale p-7 transition-[translate,background-color] duration-500 ease-out hover:-translate-y-1 hover:bg-text/[0.07]">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                            <Icon size={22} weight="fill" />
                        </span>
                        <h3 className="mt-6 text-lg font-semibold text-text">{title}</h3>
                        <p className="mt-2 leading-relaxed text-text/70">{body}</p>
                    </motion.div>
                ))}
            </div>
        </div>
    </section>
)

/* ------------------------------ how it works ------------------------------ */

const STEPS = [
    { title: "Create your account", body: "Sign up with your email or Google. It takes a minute." },
    { title: "Connect your router", body: "Paste one command into your MikroTik. NonyFi sets up the secure link for you." },
    { title: "Start selling", body: "Add packages, print vouchers or turn on Mobile Money, and watch sales come in." },
]

const HowItWorks = () => (
    <section id="how" className="scroll-mt-24 px-5 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl">
            <Heading eyebrow="How it works" title="Live in three steps" />
            <div className="mt-12 grid gap-4 md:grid-cols-3">
                {STEPS.map((s, i) => (
                    <motion.div key={s.title} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }} className="rounded-3xl bg-pale p-7 transition-[translate,background-color] duration-500 ease-out hover:-translate-y-1 hover:bg-text/[0.07]">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">{i + 1}</span>
                        <h3 className="mt-5 text-xl font-semibold tracking-tight">{s.title}</h3>
                        <p className="mt-2 text-text/75">{s.body}</p>
                    </motion.div>
                ))}
            </div>
        </div>
    </section>
)

/* --------------------------------- pricing -------------------------------- */

const ugx = (v?: string) => `UGX ${Number(v || 0).toLocaleString()}`

const Pricing = () => {
    const c = useContact().data
    const cta = useCta()
    const pct = c?.["payments.commissionPercent"] || "10"
    const mm = c?.["disbursements.mobileMoneyFeePercent"]
    const rows = [
        ["Monthly fee", "None"],
        ["Setup fee", "None"],
        ["Mobile Money payout", mm ? `${mm}% of the amount` : bandRange(c?.["disbursements.mobileMoneyFeeBands"]) || "By amount"],
        ["Bank card payout", ugx(c?.["disbursements.bankTransferFee"] || "5000")],
        ["Minimum payout", ugx(c?.["disbursements.minimumAmount"] || "1000")],
        ["Maximum payout", ugx(c?.["disbursements.maximumAmount"] || "10000000")],
    ]
    return (
        <section id="pricing" className="scroll-mt-24 px-5 py-20 sm:py-28">
            <div className="mx-auto max-w-6xl">
                <Heading eyebrow="Pricing" title="You only pay when you sell" intro="No subscriptions. NonyFi keeps a small share of each sale; the rest is yours." />
                <div className="mt-12 grid items-stretch gap-4 lg:grid-cols-[1.2fr_1fr]">
                    <motion.div {...reveal} className="flex flex-col justify-between gap-8 rounded-[2rem] bg-pale p-8 sm:p-10">
                        <p className="text-sm font-medium uppercase tracking-[0.2em] text-text/70">Platform commission</p>
                        {/* the photo shows through the digits */}
                        <motion.p
                            animate={{ backgroundPosition: ["30% 35%", "70% 65%"] }}
                            transition={{ duration: 16, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
                            className="bg-clip-text text-[8rem] sm:text-[12rem] font-bold leading-[0.8] tracking-[-0.06em] text-transparent"
                            style={{ backgroundImage: "url(/auth/login.jpg)", backgroundSize: "180%" }}
                        >
                            {pct}%
                        </motion.p>
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <p className="text-lg text-text/80">of each sale. Nothing else to pay to get started.</p>
                            <Link to={cta.to} className="group flex h-12 items-center gap-2 rounded-full bg-text px-6 font-semibold text-paper transition hover:opacity-90">
                                {cta.label} <ArrowUpRightIcon size={16} weight="bold" />
                            </Link>
                        </div>
                    </motion.div>
                    <motion.div {...reveal} className="flex flex-col gap-2 rounded-[2rem] bg-pale p-3">
                        {rows.map(([k, v]) => (
                            <div key={k} className="flex items-center justify-between gap-4 rounded-3xl bg-paper px-6 py-5">
                                <span className="text-text/75">{k}</span>
                                <span className="text-right text-lg font-semibold text-text">{v}</span>
                            </div>
                        ))}
                        <p className="px-4 py-2 text-sm text-text/60">Fees are always shown in your dashboard before you confirm a payout.</p>
                    </motion.div>
                </div>
            </div>
        </section>
    )
}

/* ----------------------------------- FAQ ---------------------------------- */

const FAQS = [
    { q: "Which routers does NonyFi work with?", a: "MikroTik routers running RouterOS. You connect each one by pasting a single command; add as many routers as you run." },
    { q: "How do my customers pay?", a: "With a printed voucher code, or with MTN or Airtel Mobile Money. Paid codes are pushed onto your router automatically." },
    { q: "When do I get my money?", a: "Sales go into your NonyFi wallet. Withdraw to Mobile Money or a bank card whenever you like; the fee is shown before you confirm." },
    { q: "Is my router safe?", a: "Routers talk to NonyFi over an encrypted VPN with a dedicated account. Remote Winbox access is closed unless you open it." },
    { q: "What if my router loses internet?", a: "Vouchers already on the router keep working. Sales and stats pick up again once it's back online." },
    { q: "Can my staff use it?", a: "Yes. Add team members with roles, so agents can sell while you keep control of payouts and settings." },
]

const Faq = () => {
    const [open, setOpen] = useState<number | null>(0)
    return (
        <section id="faq" className="scroll-mt-24 px-5 py-20 sm:py-28">
            <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.4fr]">
                <Heading eyebrow="FAQ" title={<>Good<br />questions.</>} intro="Anything else? Use the help form on the sign-in page and we'll get back to you." />
                <div className="flex flex-col gap-2">
                    {FAQS.map((f, i) => (
                        <div key={f.q} className={`rounded-3xl transition-colors ${open === i ? "bg-pale" : "bg-pale/50 hover:bg-pale"}`}>
                            <button
                                type="button"
                                onClick={() => setOpen(open === i ? null : i)}
                                className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-base sm:text-lg font-medium text-text"
                                aria-expanded={open === i}
                            >
                                {f.q}
                                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${open === i ? "bg-primary text-white rotate-180" : "bg-text/[0.07] text-text/70"}`}>
                                    <CaretDownIcon size={14} weight="bold" />
                                </span>
                            </button>
                            {open === i && <p className="px-6 pb-6 -mt-1 leading-relaxed text-text/75">{f.a}</p>}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}

/* ------------------------------ CTA + footer ------------------------------ */

const Cta = () => {
    const cta = useCta()
    return (
        <section className="px-5 pb-20 sm:pb-28">
            <motion.div
                {...reveal}
                className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-[#07080b] bg-cover bg-center px-6 py-20 text-center text-white sm:py-28"
                style={{ backgroundImage: "url(/auth/login.jpg)" }}
            >
                <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(7,8,11,0.35),rgba(7,8,11,0.85))]" />
                <div className="relative">
                    <h2 className="text-4xl sm:text-6xl font-semibold tracking-[-0.03em]">Ready when your WiFi is.</h2>
                    <p className="mx-auto mt-4 max-w-md text-lg text-white/85">Create your account, connect a router and make your first sale today.</p>
                    <Link to={cta.to} className="mx-auto mt-9 flex h-12 w-fit items-center gap-2 rounded-full bg-white px-7 font-semibold text-[#07080b] transition hover:bg-white/90">
                        {cta.label} <ArrowRightIcon size={16} weight="bold" />
                    </Link>
                </div>
            </motion.div>
        </section>
    )
}

const Footer = () => {
    const c = useContact().data
    const email = c?.["contact.supportEmail"]
    const phone = c?.["contact.supportPhone"]
    const company = c?.["legal.companyName"] || "Nonya"
    return (
        <footer className="relative overflow-hidden px-5 pt-16">
            <div className="mx-auto flex max-w-6xl flex-col gap-10 sm:flex-row sm:justify-between">
                <div className="max-w-xs">
                    <Logo size={24} />
                    <p className="mt-4 text-text/70">WiFi hotspot sales, monitoring and payouts in one place.</p>
                </div>
                <div className="grid grid-cols-2 gap-12 text-sm">
                    <div className="flex flex-col gap-3">
                        <p className="font-semibold text-text">Product</p>
                        {NAV.map(n => <a key={n.href} href={n.href} className="text-text/70 hover:text-text">{n.label}</a>)}
                    </div>
                    <div className="flex flex-col gap-3">
                        <p className="font-semibold text-text">Company</p>
                        <Link to="/terms" className="text-text/70 hover:text-text">Terms of Service</Link>
                        <Link to="/privacy" className="text-text/70 hover:text-text">Privacy Policy</Link>
                        {email && <a href={`mailto:${email}`} className="text-text/70 hover:text-text">{email}</a>}
                        {phone && <a href={`tel:${phone.replace(/\s/g, "")}`} className="text-text/70 hover:text-text">{phone}</a>}
                    </div>
                </div>
            </div>
            <p className="mx-auto mt-12 max-w-6xl pb-10 text-sm text-text/55">© {new Date().getFullYear()} {company}. All rights reserved.</p>
        </footer>
    )
}

const Landing = () => (
    <MotionConfig reducedMotion="user">
    <div className="relative min-h-dvh overflow-x-clip bg-paper text-text">
        <Aurora />
        <div className="relative">
            <Nav />
            <main>
                <Hero />
                <Features />
                <HowItWorks />
                <Pricing />
                <Faq />
                <Cta />
            </main>
            <Footer />
        </div>
    </div>
    </MotionConfig>
)

export default Landing
