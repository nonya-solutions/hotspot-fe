import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import AppRouter from "./routes/index"
import { ToastContainer } from "react-toastify"
// import { useState } from "react"
// import { Post } from "./api"
// Created once: building it inside the component would throw the whole
// cache away on every App render.
const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } },
})

const App = () => {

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
      <AppRouter />
      <ToastContainer
        closeButton={false}
        toastStyle={{ backgroundColor: "var(--color-pale)", color: "var(--color-text)" }} />
    </QueryClientProvider>

  )
}

export default App