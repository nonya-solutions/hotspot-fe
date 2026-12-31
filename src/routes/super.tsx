import { Route, Routes } from "react-router"
import SuperLayout from "../components/SuperLayout"
import Overview from "../pages/super/overview"
import Tenants from "../pages/super/tenants"
import Payouts from "../pages/super/payouts"
import Wallet from "../pages/super/wallet"
import Routers from "../pages/super/routers"
import RouterMap from "../pages/super/map"
import Policy from "../pages/super/policy"
import Sms from "../pages/super/sms"
import ServerSettings from "../pages/super/settings"
import Messages from "../pages/super/messages"
import Testing from "../pages/super/testing"
import Development from "../pages/super/development"
import Profile from "../pages/admin/profile"
import Support from "../pages/super/support"
import NotFound from "../pages/base/NotFound"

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
