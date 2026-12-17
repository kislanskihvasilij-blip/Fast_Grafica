import { createRoot } from "react-dom/client"
import "@fontsource/poppins/latin-700.css"
import "@fontsource-variable/manrope/index.css"
import "./styles.css"
import App from "./App"

try {
  document.documentElement.classList.toggle("dark", localStorage.theme === "dark")
} catch {
  // Storage may be disabled in an embedded or private browsing context.
}
createRoot(document.getElementById("root")!).render(<App />)
