/** Lo que se cuenta junto a cada pieza: un recorrido por costa, selva y sierra.
 * Fuentes. Caballito: agencia Andina y diario Correo. Kené: resolución del INC de 2008 y Smithsonian. Canal: Andina, Deza y Castañeda. Clarín: Civallero, 2013. */
export type IdNota = "canal" | "clarin" | "caballito" | "kene";
export interface Nota {
  /** lo que dice la plaquita */ placa: string;
  region: "Costa" | "Sierra" | "Selva";
  lugar: string;
  titulo: string;
  parrafos: string[];
  /** siguiente parada del recorrido */ sigue: IdNota;
}
export const NOTAS: Record<IdNota, Nota> = {
  caballito: {
    placa: "Caballito de totora",
    region: "Costa",
    lugar: "Huanchaco, La Libertad",
    sigue: "kene",
    titulo: "El caballito de totora",
    parrafos: [
      "Los pescadores de Huanchaco lo arman con la totora que ellos mismos cuidan en pozas y dejan secar. Los suyos pasan de cuatro metros y duran cerca de un mes en el mar.",
      "Hay cerámica de hace siglos con pescadores montados sobre uno igual. Al lado crece la totora, con los pies en el agua.",
    ],
  },
  kene: {
    placa: "Kené shipibo-konibo",
    region: "Selva",
    lugar: "Ucayali",
    sigue: "canal",
    titulo: "El kené, un dibujo que nace de la selva",
    parrafos: [
      "Así llama el pueblo shipibo-konibo a los diseños con que cubre telas, cerámica y piel. Los crean sobre todo mujeres y son Patrimonio Cultural de la Nación desde 2008.",
      "Dicen que ya estaban en la naturaleza, como en las hojas de la fitonia que crece aquí. Este dibujo es un homenaje, no una obra shipiba.",
    ],
  },
  canal: {
    placa: "Canal de Cumbemayo",
    region: "Sierra",
    lugar: "Cajamarca",
    sigue: "caballito",
    titulo: "Un canal como el de Cumbemayo",
    parrafos: [
      "A unos 3,500 metros de altura, cerca de la ciudad de Cajamarca, hay un canal tallado en la roca hace cerca de tres mil años. Este es un homenaje en pequeño.",
      "El original gira en ángulos rectos y baja apenas milímetro y medio por cada metro. Todavía no se sabe con certeza para qué servían esos quiebres.",
    ],
  },
  clarin: {
    placa: "Clarín cajamarquino",
    region: "Sierra",
    lugar: "Cajamarca",
    sigue: "caballito",
    titulo: "El clarín cajamarquino",
    parrafos: [
      "Una trompeta de caña de más de tres metros, con una calabaza por bocina. Se toca en alto y se sopla por un lado.",
      "Suena en fiestas, ceremonias y faenas del campo, acompañada por la caja y una flauta de tres agujeros. Quienes la tocan dicen que el clarín y la caja conversan.",
    ],
  },
};
export const esNota = (z: string): z is IdNota => z in NOTAS;
