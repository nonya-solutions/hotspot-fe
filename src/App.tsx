import ReceiptModal from "./components/ReceiptModal"
import { QueryClientProvider } from "@tanstack/react-query"
import { MotionConfig } from "framer-motion"
import { Fragment, useEffect, useState, type ReactNode } from "react"
import { useUiPrefs } from "./store/ui"
import AppRouter from "./routes/index"
import { ToastContainer } from "react-toastify"
import { queryClient } from "./api/queryClient"
import { useLiveConnection } from "./live/stream"
import OfflineScreen from "./components/OfflineScreen"
import InstallModal from "./components/InstallModal"
import ConfirmIdentity from "./components/ConfirmIdentity"
import PageBoundary from "./components/PageBoundary"
import { useAuthStore } from "./store/auth"
import { lazyPage } from "./utils/lazyPage"
import { lite } from "./utils/device"
import { getCountry, getCurrency, getMinAmount, setMarket } from "./utils/currency"
import { useQuery } from "@tanstack/react-query"
import { API_BASE_URL } from "./api/base"
import { useAppUpdates } from "./pwa/update"

const PushSync = lazyPage(() => import("./components/PushSync"))

/** The app's one currency (from APP_COUNTRY on the API, public: the landing
 *  page needs it too). Re-mounts the pages if it changes, so every amount
 *  shows the new one; the last value is kept for an instant first paint. */
const CurrencyGate = ({ children }: { children: ReactNode }) => {
  const market = useQuery({
    queryKey: ["app-config"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE_URL}/public/app-config`)
      if (!res.ok) throw new Error(`app-config ${res.status}`)
      return (await res.json()) as { currency: string; country: string; minAmount: number }
    },
    staleTime: 10 * 60_000,
    retry: 2,
  }).data
  const [shown, setShown] = useState(() => getCountry() + getCurrency() + getMinAmount())
  useEffect(() => {
    if (setMarket(market)) setShown(getCountry() + getCurrency() + getMinAmount())
  }, [market])
  return <Fragment key={shown}>{children}</Fragment>
}
// import { useState } from "react"
// import { Post } from "./api"

const App = () => {
  const animations = useUiPrefs(s => s.animations)
  const signedIn = useAuthStore(s => Boolean(s.token))
  // One live-updates stream per tab while signed in (see live/stream.ts).
  useLiveConnection()
  // New app versions: switch over on page change and carry the screen over.
  useAppUpdates()
  // Lets CSS switch off its own transitions too (see index.css).
  useEffect(() => {
    document.documentElement.setAttribute("data-motion", animations ? "on" : "off")
    document.documentElement.toggleAttribute("data-lite", lite)
  }, [animations])

  // const [cmd, setCmd] = useState("")


  // const handler = async () => {
  //   const { data } = await Post<{ cmd: string }, any>("router/cmd", { cmd })
  //   console.log(data)
  // }
  return (
    // <textarea
    //   onKeyDown={(e) => e?.key == "Enter" && handler()}
    //   value={cmd} onChange={(e) => setCmd(e?.currentTarget?.value)} placeholder="your command" className="outline p-4 border-text/10 h-screen  w-full"  >

    // </textarea>
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion={animations ? "user" : "always"}>
      <CurrencyGate><AppRouter /></CurrencyGate>
      {/* A custom theme name means none of react-toastify's built-in
          light/dark rules apply; the "app" theme is styled in index.css
          with our surface colours and a primary progress bar. */}
      <ToastContainer theme="app" closeButton={false} />
      <OfflineScreen />
      <InstallModal />
      {signedIn && <PageBoundary quiet><PushSync /></PageBoundary>}
      <ReceiptModal />
      <ConfirmIdentity />
      </MotionConfig>
    </QueryClientProvider>

  )
}

export default App