import { Link } from "react-router"
import LegalLayout, { LegalSection } from "./LegalLayout"
import { Legal, useLegal } from "./legal"


const buildSections = ({ company, product, country }: Legal): LegalSection[] => [
    {
        id: "agreement",
        title: "Agreement",
        body: (
            <>
                <p>
                    These terms are an agreement between you and {company} for the use of {product}, a service for
                    running paid WiFi hotspots: selling vouchers and Mobile Money packages, monitoring routers and
                    receiving payouts. By creating an account or using {product}, you agree to these terms.
                </p>
                <p>
                    If you use {product} for a business, you confirm you can bind that business, and "you" means the
                    business.
                </p>
            </>
        ),
    },
    {
        id: "accounts",
        title: "Your account",
        body: (
            <ul>
                <li>You sign in with an email and password or with Google. Keep your login details private; you are responsible for activity on your account.</li>
                <li>You can add team members. You are responsible for what they do and for the roles you give them.</li>
                <li>Give us accurate details and keep them up to date, including your phone number for payouts.</li>
                <li>You must be at least 18 years old and able to enter a contract under the laws of {country}.</li>
            </ul>
        ),
    },
    {
        id: "routers",
        title: "Routers and remote access",
        body: (
            <>
                <p>
                    To manage a router, you run a setup command on it. This connects the router to {product} over an
                    encrypted VPN and creates a dedicated account the service uses to provision vouchers and read
                    usage statistics.
                </p>
                <ul>
                    <li>Only connect routers you own or are authorised to manage.</li>
                    <li>Opening remote (Winbox) access exposes the router to the internet. You choose when to open and close it, and you are responsible for the router's own admin password.</li>
                    <li>We may disconnect a router that harms the service or other users.</li>
                </ul>
            </>
        ),
    },
    {
        id: "payments",
        title: "Sales, fees and payouts",
        body: (
            <>
                <p>
                    Customer payments are processed by our payment partners (such as pawaPay and the Mobile Money
                    networks). Money collected for your sales is credited to your {product} wallet.
                </p>
                <ul>
                    <li><strong>Platform commission.</strong> {company} keeps a percentage of each sale. The current rate is shown in your dashboard under Settings → Advanced → Platform fees.</li>
                    <li><strong>Top-ups.</strong> Adding money to your wallet may carry a fee, shown there and before you pay.</li>
                    <li><strong>SMS.</strong> Messages sent on your behalf are charged at the rate shown there.</li>
                    <li><strong>Payouts.</strong> You can withdraw your balance to Mobile Money. Each payout has a fee and a minimum amount, both shown before you confirm. Payouts may be reviewed before they are sent; a rejected payout is refunded to your wallet, fee included.</li>
                    <li>We may change fees with notice in the dashboard. Changes apply to sales and payouts made after the change.</li>
                    <li>You are responsible for your own taxes and for refunds you agree to give your customers.</li>
                </ul>
            </>
        ),
    },
    {
        id: "customers",
        title: "Your hotspot customers",
        body: (
            <>
                <p>
                    You are the provider of WiFi to your customers. You decide your packages and prices and are
                    responsible for how your hotspot is used, for following local laws on internet services, and for
                    any terms you give your customers.
                </p>
                <p>
                    When customers pay or log in, {product} processes their details (such as phone number) on your
                    behalf so the service works. See the <Link to="/privacy">Privacy Policy</Link>.
                </p>
            </>
        ),
    },
    {
        id: "acceptable-use",
        title: "Acceptable use",
        body: (
            <>
                <p>Do not use {product} to:</p>
                <ul>
                    <li>break the law, including fraud, money laundering or selling access you don't have the right to sell;</li>
                    <li>send spam or unwanted messages;</li>
                    <li>attack, probe or overload the service, other routers or other users;</li>
                    <li>reverse-engineer the service or get around its limits or security.</li>
                </ul>
            </>
        ),
    },
    {
        id: "suspension",
        title: "Suspension and closing your account",
        body: (
            <>
                <p>
                    We may suspend an account that breaks these terms, puts customers or the service at risk, or is
                    under a fraud or payment investigation. While suspended, you and your team can't use the
                    dashboard; your routers keep running. Where we can, we'll tell you why and how to fix it.
                </p>
                <p>
                    You can stop using {product} at any time. Any balance owed to you, less fees and amounts under
                    dispute, will be paid out to you.
                </p>
            </>
        ),
    },
    {
        id: "availability",
        title: "Service availability",
        body: (
            <p>
                We work to keep {product} running, but we can't promise it will always be available or error-free.
                Routers depend on their own power and internet connection, which we don't control. We may change or
                improve features over time.
            </p>
        ),
    },
    {
        id: "liability",
        title: "Liability",
        body: (
            <p>
                To the extent the law allows, {company} is not liable for indirect or lost-profit damages, and our total
                liability for any claim is limited to the fees you paid us in the three months before the claim. Nothing
                here limits liability that cannot be limited by law.
            </p>
        ),
    },
    {
        id: "changes",
        title: "Changes to these terms",
        body: (
            <p>
                We may update these terms. We'll show the date at the top and tell you in the dashboard about
                important changes. Continuing to use {product} after a change means you accept it.
            </p>
        ),
    },
    {
        id: "law",
        title: "Governing law",
        body: <p>These terms are governed by the laws of {country}, and disputes go to the courts of {country}.</p>,
    },
]

const Terms = () => {
    const legal = useLegal()
    return (
        <LegalLayout
            title="Terms of Service"
            intro={<p>Please read these terms carefully. They explain what you can expect from {legal.product} and what we expect from you.</p>}
            sections={buildSections(legal)}
        />
    )
}

export default Terms
