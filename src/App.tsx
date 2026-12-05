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
import { getCurrency, setCurrency } from "./utils/currency"
import { usePaymentConfig } from "./api/payment"

/** Re-mounts the pages if the business currency changes (first load, or
 *  after the API switches market), so every amount shows the new one. */
const CurrencyGate = ({ children }: { children: ReactNode }) => {
  const market = usePaymentConfig().data?.currency
  const [currency, setShown] = useState(getCurrency)
  useEffect(() => {
    if (setCurrency(market)) setShown(getCurrency())
  }, [market])
  return <Fragment key={currency}>{children}</Fragment>
}
// import { useState } from "react"
// import { Post } from "./api"

const App = () => {
  const animations = useUiPrefs(s => s.animations)
  // One live-updates stream per tab while signed in (see live/stream.ts).
  useLiveConnection()
  // Lets CSS switch off its own transitions too (see index.css).
  useEffect(() => {
    document.documentElement.setAttribute("data-motion", animations ? "on" : "off")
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
      </MotionConfig>
    </QueryClientProvider>

  )
}

export default App