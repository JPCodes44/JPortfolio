import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Plate } from "./components/Plate";
import { type IllustrationId, illustrations } from "./illustrations";
import "@fontsource-variable/google-sans-flex/wdth.css";
import "@fontsource-variable/martian-mono";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("#root missing");

/** Dev-only: `/?only=<illustrationId>` shows one illustration on its own for checking. */
const only = import.meta.env.DEV ? new URLSearchParams(location.search).get("only") : null;
const Only = only && only in illustrations ? illustrations[only as IllustrationId] : null;

createRoot(root).render(
  <StrictMode>
    {Only ? (
      <main className="mx-auto max-w-5xl px-6 py-24">
        <Plate fig="00" title={only ?? ""} caption="Preview">
          <Only />
        </Plate>
      </main>
    ) : (
      <App />
    )}
  </StrictMode>,
);
