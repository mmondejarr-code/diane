import { createRoot } from "react-dom/client";
import App from "./App";
import Oops from "./components/Oops";
import "./styles.css";
import "./lib/theme";

createRoot(document.getElementById("root")!).render(<Oops><App /></Oops>);
