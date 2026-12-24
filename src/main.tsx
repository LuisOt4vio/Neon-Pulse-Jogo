import { createRoot } from "react-dom/client";
import "./ui.css";
import "./hud.css";
import "./machines.css";
import "./scenes.css";
import "./screens.css";
import App from "./App";

const root = createRoot(document.getElementById("root")!);
root.render(<App />);
