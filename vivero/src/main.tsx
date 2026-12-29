import "@fontsource/alegreya-sans/latin-400.css";
import "@fontsource/alegreya-sans/latin-400-italic.css";
import "@fontsource/alegreya-sans/latin-500.css";
import "@fontsource/alegreya-sans/latin-700.css";
import "@fontsource/alegreya-sans/latin-800.css";
import "./estilos.css";
import { createRoot } from "react-dom/client";
import { esTele, hay3D } from "@motor/calidad";
import { cuidarFotos } from "@motor/red";
import { Fallo } from "@motor/ui/Fallo";
import { Resguardo } from "@motor/ui/Resguardo";
import * as acc from "./tienda";
import { Marca } from "./ui/Marca";
import { Tienda } from "./ui/Tienda";
import { turno } from "./turno";

// todas las letras desde la portada: la cursiva del nombre científico se pedía al abrir la primera ficha y salía un momento con otra letra
for (const f of document.fonts) f.load().catch(() => undefined);
cuidarFotos();
document.documentElement.toggleAttribute("data-tele", esTele(navigator.userAgent));
if (!hay3D()) acc.useTienda.setState({ fase: "plana", motivo: "navegador" });
acc.alEscanear();
createRoot(document.getElementById("raiz")!).render(
  <Resguardo
    fallo={(seguir) => (
      <Fallo
        marca={<Marca />}
        que="El vivero"
        motivo="interfaz"
        alSeguir={() => {
          acc.sinEscena();
          seguir();
        }}
      />
    )}
  >
    <Tienda />
  </Resguardo>,
);

// solo al programar y en las pruebas: acceso desde la consola
if (import.meta.env.DEV || import.meta.env.MODE === "prueba")
  Object.assign(window, { tienda: acc.useTienda, mundo: acc.elMundo, acc, turno });
