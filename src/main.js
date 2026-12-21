import { App } from "./ui/app.js";
const root = document.querySelector("#app");
if (!root) {
    throw new Error("App-Container #app fehlt.");
}
new App(root);
