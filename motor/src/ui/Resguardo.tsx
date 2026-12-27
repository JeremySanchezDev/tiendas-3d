import { Component, type ReactNode } from "react";

/** Si una parte de la interfaz falla al dibujarse, React la quita toda y la pantalla queda vacía. Esto pone `fallo` en su lugar; `seguir` vuelve a dibujarla. */
export class Resguardo extends Component<
  { fallo: (seguir: () => void) => ReactNode; children: ReactNode },
  { roto: boolean }
> {
  override state = { roto: false };
  static getDerivedStateFromError(): { roto: boolean } {
    return { roto: true };
  }
  private seguir = (): void => this.setState({ roto: false });
  override render(): ReactNode {
    return this.state.roto ? this.props.fallo(this.seguir) : this.props.children;
  }
}
