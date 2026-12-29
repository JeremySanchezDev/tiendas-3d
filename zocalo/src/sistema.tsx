import "@fontsource-variable/archivo/standard.css";
import "./estilos.css";
import { createRoot } from "react-dom/client";
import { Sistema } from "@motor/ventas/ui/Sistema";
import { Marca } from "./ui/Marca";
import { APP, caja, retrato } from "./ventas";

createRoot(document.getElementById("raiz")!).render(
  <Sistema
    tienda={{ nombre: "Al Cubo", caja, app: APP, foto: (id) => `../${retrato(id)}` }}
    marca={<Marca />}
    extra={
      <a className="enlace" href="../">
        Ir a la tienda 3D
      </a>
    }
  />,
);
if (import.meta.env.DEV || import.meta.env.MODE === "prueba") Object.assign(window, { caja });
