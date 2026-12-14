import "./style.css";
import { App } from "./ui/app";

const root = document.querySelector<HTMLDivElement>("#app");
if (!root) {
  throw new Error("App-Container #app fehlt.");
}

new App(root);
