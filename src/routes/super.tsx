import { lazyPage, preloadCurrent } from "../utils/lazyPage"
import { Route, Routes } from "react-router"
import SuperLayout from "../components/SuperLayout"
import NotFound from "../pages/base/NotFound"

const Overview = lazyPage(() => import("../pages/super/overview"))
const Tenants = lazyPage(() => import("../pages/super/tenants"))
const Payouts = lazyPage(() => import("../pages/super/payouts"))
const Wallet = lazyPage(() => import("../pages/super/wallet"))
const Routers = lazyPage(() => import("../pages/super/routers"))
const RouterMap = lazyPage(() => import("../pages/super/map"))
const Policy = lazyPage(() => import("../pages/super/policy"))
const Sms = lazyPage(() => import("../pages/super/sms"))
const ServerSettings = lazyPage(() => import("../pages/super/settings"))
const Messages = lazyPage(() => import("../pages/super/messages"))
const Testing = lazyPage(() => import("../pages/super/testing"))
const Development = lazyPage(() => import("../pages/super/development"))
const Profile = lazyPage(() => import("../pages/admin/profile"))
const Support = lazyPage(() => import("../pages/super/support"))
preloadCurrent({ "": Overview, tenants: Tenants, payouts: Payouts, wallet: Wallet, routers: Routers, map: RouterMap, policy: Policy, sms: Sms, settings: ServerSettings, messages: Messages, testing: Testing, development: Development, profile: Profile, support: Support })

/** Platform console. Super admins are created with the API's CLI. */
const Super = () => (
    <SuperLayout>
        <Routes>
            <Route path="/" Component={Overview} />
            <Route path="/tenants" Component={Tenants} />
            <Route path="/payouts" Component={Payouts} />
            <Route path="/wallet" Component={Wallet} />
            <Route path="/routers" Component={Routers} />
            <Route path="/map" Component={RouterMap} />
            <Route path="/support" Component={Support} />
            <Route path="/sms" Component={Sms} />
            <Route path="/settings" Component={ServerSettings} />
            <Route path="/messages" Component={Messages} />
            <Route path="/testing" Component={Testing} />
            <Route path="/development" Component={Development} />
            <Route path="/profile" Component={Profile} />
            <Route path="/policy" Component={Policy} />
            <Route path="/*" Component={NotFound} />
        </Routes>
    </SuperLayout>
)

export default Super
