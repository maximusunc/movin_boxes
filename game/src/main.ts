import { ENGINE_VERSION } from "@movin/engine";

const app = document.getElementById("app");
if (app) app.textContent = "Movin Boxes, engine " + ENGINE_VERSION;
