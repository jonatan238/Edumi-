import { useState } from "react";
import { currentWindowLabel } from "./lib/backend";
import ProjectorScreen from "./projector/ProjectorScreen";
import Shell from "./shell/Shell";
import UpdateOffer from "./shell/UpdateOffer";
import { StartupGate } from "./shell/StartupScreen";

/** La misma app sirve a dos ventanas: la de la docente y la del proyector (solo lectura). */
export default function App() {
  const [label] = useState(currentWindowLabel);
  return label === "projector" ? (
    <ProjectorScreen />
  ) : (
    <StartupGate>
      <Shell />
      <UpdateOffer />
    </StartupGate>
  );
}
