import "@fontsource-variable/dm-sans/index.css";
import "./ui/base.css";
import "./style.css";
import { mount } from "svelte";
import App from "./App.svelte";
mount(App, { target: document.querySelector("#app") });
