/** Lo que pesa cada archivo de `public/recursos`, en bytes. Lo prepara vite.comun.ts. */
declare module "virtual:pesos" {
  const pesos: Readonly<Record<string, number>>;
  export default pesos;
}
