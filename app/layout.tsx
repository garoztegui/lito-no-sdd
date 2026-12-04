import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/next';
import MenuCuenta from './menu-cuenta';
import PerfilObligatorio from './perfil-obligatorio';
import './globals.css';

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="es"><body>
    <PerfilObligatorio>
    <div className="barra-marca"><div className="barra-marca-interior">
      <a className="identidad" href="/" aria-label="LITO masajes & fisioterapia, ir al inicio"><span className="identidad-simbolo" aria-hidden="true" /><span>LITO<br />MASAJES &amp; FISIOTERAPIA</span></a>
      <MenuCuenta />
    </div></div>
    {children}
    <footer className="pie-sitio"><span>LITO MASAJES &amp; FISIOTERAPIA</span><span aria-hidden="true" className="pie-marcas" /></footer>
    </PerfilObligatorio>
    <Analytics />
  </body></html>;
}
