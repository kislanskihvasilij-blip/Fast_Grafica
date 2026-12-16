import { createRoot } from "react-dom/client"
import "@fontsource/poppins/latin-700.css"
import "@fontsource/poppins/latin-600.css"
import "@fontsource-variable/manrope/index.css"

import "@fontsource/ibm-plex-mono/cyrillic-400.css"
import "@fontsource/libre-baskerville/latin-400.css"
import "./styles.css"
import App from "./App"
document.documentElement.classList.toggle("dark", localStorage.theme === "dark")
createRoot(document.getElementById("root")!).render(<App />)
