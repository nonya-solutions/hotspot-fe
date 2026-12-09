import { ReactNode } from "react"
import { Link } from "react-router"
import { ArrowLeftIcon } from "@phosphor-icons/react"
import Logo from "../../components/Logo"
import { useLegal } from "./legal"

export interface LegalSection {
    id: string
    title: string
    body: ReactNode
}

/** Shared shell for the Terms of Service and Privacy Policy pages. */
const LegalLayout = ({ title, intro, sections }: { title: string; intro: ReactNode; sections: LegalSection[] }) => {
    const legal = useLegal()
    return (
    <div className="min-h-dvh bg-paper text-text">
        <header className="sticky top-0 z-10 bg-paper/85 backdrop-blur pt-[env(safe-area-inset-top)]">
            <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
                <Link to="/" aria-label="NonyFi home"><Logo size={24} /></Link>
                <nav className="flex items-center gap-5 text-sm text-text/60">
                    <Link to="/terms" className="hover:text-text">Terms</Link>
                    <Link to="/privacy" className="hover:text-text">Privacy</Link>
                    <button type="button" onClick={() => history.length > 1 ? history.back() : (location.href = "/")} className="hidden sm:flex items-center gap-1.5 hover:text-text">
                        <ArrowLeftIcon size={14} /> Back
                    </button>
                </nav>
            </div>
        </header>

        <div className="mx-auto grid max-w-5xl gap-10 px-5 py-10 lg:grid-cols-[220px_1fr] lg:py-14">
            {/* Contents */}
            <aside className="lg:sticky lg:top-24 lg:self-start">
                <p className="mb-3 text-xs font-medium uppercase tracking-wider text-text/40">On this page</p>
                <ol className="flex flex-col gap-1.5 text-sm">
                    {sections.map((s, i) => (
                        <li key={s.id}>
                            <a href={`#${s.id}`} className="text-text/60 hover:text-primary">
                                {i + 1}. {s.title}
                            </a>
                        </li>
                    ))}
                </ol>
            </aside>

            <article className="min-w-0 max-w-2xl">
                <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
                <p className="mt-2 text-sm text-text/45">Last updated {legal.updated}</p>
                <div className="mt-6 text-[0.95rem] leading-7 text-text/75">{intro}</div>

                <div className="mt-10 flex flex-col gap-10">
                    {sections.map((s, i) => (
                        <section key={s.id} id={s.id} className="scroll-mt-24">
                            <h2 className="text-lg font-semibold text-text">
                                {i + 1}. {s.title}
                            </h2>
                            <div className="mt-3 flex flex-col gap-3 text-[0.95rem] leading-7 text-text/75 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5 [&_strong]:text-text [&_a]:text-primary [&_a:hover]:underline">
                                {s.body}
                            </div>
                        </section>
                    ))}
                </div>

                <div className="mt-14 flex flex-col gap-1 rounded-xl bg-pale p-6 text-sm text-text/70">
                    <p>
                        Questions about this page?{" "}
                        {legal.email ? (
                            <>Email <a className="text-primary hover:underline" href={`mailto:${legal.email}`}>{legal.email}</a>.</>
                        ) : (
                            <>Use the help form on the <Link to="/auth/login" className="text-primary hover:underline">sign-in page</Link>.</>
                        )}
                    </p>
                    <p className="text-text/50">
                        {legal.company}{legal.address ? `, ${legal.address}` : ""}, {legal.country}
                    </p>
                </div>
            </article>
        </div>
    </div>
    )
}

export default LegalLayout
