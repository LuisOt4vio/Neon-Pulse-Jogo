import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";
import { prepareSurfaces } from "./game/textures";

const root = createRoot(document.getElementById("root")!);
void prepareSurfaces().then(() => root.render(<App />));
