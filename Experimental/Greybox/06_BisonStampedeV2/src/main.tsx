import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

// No StrictMode: the engine owns a WebGL context and must not be mounted twice.
createRoot(document.getElementById("root")!).render(<App />);
