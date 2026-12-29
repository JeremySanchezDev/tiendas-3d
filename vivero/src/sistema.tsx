import "@fontsource/alegreya-sans/latin-400.css";
import "@fontsource/alegreya-sans/latin-500.css";
import "@fontsource/alegreya-sans/latin-700.css";
import "@fontsource/alegreya-sans/latin-800.css";
import "./estilos.css";
import { createRoot } from "react-dom/client";
import { Sistema } from "@motor/ventas/ui/Sistema";
import { Marca } from "./ui/Marca";
import { caja } from "./ventas";

createRoot(document.getElementById("raiz")!).render(
  <Sistema
    tienda={{ nombre: "Tierra Suelta", caja, cosecha: true, foto: (id) => `../retratos/${id}.webp` }}
    marca={<Marca />}
    extra={
      <a className="enlace" href="../">
        Ir a la tienda 3D
      </a>
    }
  />,
);
if (import.meta.env.DEV || import.meta.env.MODE === "prueba") Object.assign(window, { caja });
