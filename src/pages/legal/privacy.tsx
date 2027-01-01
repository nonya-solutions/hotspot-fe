import { Link } from "react-router"
import LegalLayout, { LegalSection } from "./LegalLayout"
import { Legal, useLegal } from "./legal"


const buildSections = ({ company, product, country, email }: Legal): LegalSection[] => [
    {
        id: "who",
        title: "Who we are",
        body: (
            <p>
                {product} is run by {company} in {country}. For your account data we are the data controller. For the
                data of your hotspot customers, you are the controller and we process it on your behalf.
            </p>
        ),
    },
    {
        id: "collect",
        title: "What we collect",
        body: (
            <>
                <p><strong>About you and your team</strong></p>
                <ul>
                    <li>Name, email and phone number.</li>
                    <li>Your password, stored only as a secure hash. If you use Google, we receive your name, email and Google account ID. We never see your Google password.</li>
                    <li>Business settings, packages, prices and your team's roles.</li>
                    <li>Payout destinations (Mobile Money number, bank, account number and account name) and your wallet history.</li>
                </ul>
                <p><strong>About your routers</strong></p>
                <ul>
                    <li>Router name, model, location notes and VPN address.</li>
                    <li>The router's position on the map, if you set it. When you tap "Use my location", your device's position is read once and saved as the router's; your device isn't tracked.</li>
                    <li>Health and usage samples (CPU, memory, traffic, number of users) every 30 seconds. We keep these for 24 hours, then delete them.</li>
                </ul>
                <p><strong>About your hotspot customers</strong></p>
                <ul>
                    <li>Phone number and name when they pay with Mobile Money, voucher codes, when a voucher was first used, and live session details (device address, data used) while they're online.</li>
                </ul>
            </>
        ),
    },
    {
        id: "use",
        title: "How we use it",
        body: (
            <ul>
                <li>To run the service: sign you in, provision vouchers on your routers, show your dashboard and analytics.</li>
                <li>To process payments, commissions and payouts, and keep accurate records.</li>
                <li>To send messages you've turned on, such as voucher codes by SMS.</li>
                <li>To keep the service secure and prevent fraud.</li>
                <li>To meet legal and accounting obligations.</li>
            </ul>
        ),
    },
    {
        id: "share",
        title: "Who we share it with",
        body: (
            <>
                <p>We don't sell personal data. We share it only with providers that help run {product}:</p>
                <ul>
                    <li><strong>Payment partners</strong> (such as pawaPay, MTN Mobile Money and Airtel Money) to take payments and send payouts.</li>
                    <li><strong>Google</strong>, if you choose to sign in with Google.</li>
                    <li><strong>Hosting and SMS providers</strong> that store data or deliver messages for us.</li>
                    <li><strong>Authorities</strong>, when the law requires it.</li>
                </ul>
            </>
        ),
    },
    {
        id: "keep",
        title: "How long we keep it",
        body: (
            <ul>
                <li>Router health and usage samples: 24 hours.</li>
                <li>Account, sales, wallet and payout records: while your account is open, then as long as the law requires for financial records.</li>
                <li>Deleted items may stay in backups for a short time before they are overwritten.</li>
            </ul>
        ),
    },
    {
        id: "security",
        title: "Security",
        body: (
            <p>
                Connections to {product} are encrypted. Routers talk to us over an encrypted VPN, and the router
                credentials we use are stored encrypted. Passwords are hashed. Access to the platform's administration
                is limited to authorised staff.
            </p>
        ),
    },
    {
        id: "rights",
        title: "Your rights",
        body: (
            <>
                <p>
                    Under {country}'s Data Protection and Privacy Act, 2019, you can ask to see, correct or delete
                    your personal data, and object to how we use it.{" "}
                    {email
                        ? <>Email <a href={`mailto:${email}`}>{email}</a> and we'll reply within 30 days.</>
                        : <>Send a request through the help form on the sign-in page and we'll reply within 30 days.</>}
                </p>
                <p>
                    If you're a hotspot customer, contact the business that runs the hotspot first. We'll help them
                    respond.
                </p>
            </>
        ),
    },
    {
        id: "browser",
        title: "Your browser",
        body: (
            <p>
                {product} saves your session and preferences (such as the selected router) in your browser's local
                storage so you stay signed in. We don't use advertising cookies or trackers.
            </p>
        ),
    },
    {
        id: "changes",
        title: "Changes",
        body: (
            <p>
                We'll update the date at the top when this policy changes and tell you in the dashboard about
                important changes. See also our <Link to="/terms">Terms of Service</Link>.
            </p>
        ),
    },
]

const Privacy = () => {
    const legal = useLegal()
    return (
        <LegalLayout
            title="Privacy Policy"
            intro={<p>This policy explains what information {legal.product} collects, why, and the choices you have.</p>}
            sections={buildSections(legal)}
        />
    )
}

export default Privacy
