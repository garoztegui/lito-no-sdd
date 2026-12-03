'use client';

import ModalInformativo from './modal-informativo';

import { createBrowserClient } from '@supabase/ssr';
import { useEffect, useState } from 'react';
import Agenda from './agenda';
import MisCitas from './mis-citas';
import MenuAdmin from './menu-admin';
import JuegoLito from './juego-lito';
import { conLimite } from './limite';

type AccesoCliente = 'cliente' | 'cliente-con-juego' | 'cliente-error-juego';

async function consultarAccesoJuego(): Promise<AccesoCliente> {
  const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const juego = await conLimite(signal => supabase.from('configuracion_juego')
    .select('habilitado_usuarios').abortSignal(signal).maybeSingle()).catch(() => null);
  if (juego?.error || typeof juego?.data?.habilitado_usuarios !== 'boolean') return 'cliente-error-juego';
  return juego.data.habilitado_usuarios ? 'cliente-con-juego' : 'cliente';
}

export default function AgendaCliente({ onSolicitudFinalizada, versionCitas }: { onSolicitudFinalizada: () => void; versionCitas: number }) {
  const [acceso, setAcceso] = useState<'cargando' | AccesoCliente | 'administrador' | 'error'>('cargando');
  const [version, setVersion] = useState(0);
  const [seccion, setSeccion] = useState<'menu' | 'citas' | 'reserva' | 'juego'>('menu');

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('juego') === '1') {
      setSeccion('juego');
      window.history.replaceState(null, '', '/');
    }
  }, []);

  useEffect(() => {
    let vigente = true;
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    async function consultar() {
      setAcceso('cargando');
      try {
        const { data: { user }, error } = await conLimite(() => supabase.auth.getUser());
        if (error || !user) throw new Error('Sin sesión');
        const perfil = await conLimite(signal => supabase.from('perfiles').select('es_administrador').eq('id', user.id).abortSignal(signal).maybeSingle());
        if (perfil.error || !perfil.data || typeof perfil.data.es_administrador !== 'boolean') throw new Error('Sin perfil');
        if (!vigente) return;
        if (perfil.data.es_administrador) {
          setAcceso('administrador');
          return;
        }
        setAcceso('cliente');
        const accesoJuego = await consultarAccesoJuego();
        if (vigente) setAcceso(accesoJuego);
      } catch {
        if (vigente) setAcceso('error');
      }
    }
    void consultar();
    return () => { vigente = false; };
  }, [version]);

  async function reintentarJuego() {
    setAcceso('cliente');
    setAcceso(await consultarAccesoJuego());
  }

  if (acceso === 'cargando') return <p>Comprobando acceso a reservas...</p>;
  if (acceso === 'error') return <section><ModalInformativo mensaje="No se pudo comprobar el acceso a reservas." /><button type="button" onClick={() => setVersion(valor => valor + 1)}>Reintentar</button></section>;
  const puedeJugar = acceso === 'administrador' || acceso === 'cliente-con-juego';
  if (seccion === 'juego' && puedeJugar) return <><button className="volver-menu" type="button" onClick={() => setSeccion('menu')}>Volver al menú</button><JuegoLito /></>;
  if (acceso === 'administrador') return <MenuAdmin onJugar={() => setSeccion('juego')} />;
  if (seccion === 'menu' || seccion === 'juego') return <nav className="menu-cliente" aria-label="Opciones de cliente">
    <button type="button" onClick={() => setSeccion('citas')}>Mis citas</button>
    <button type="button" onClick={() => setSeccion('reserva')}>Reservar cita</button>
    {puedeJugar && <button type="button" onClick={() => setSeccion('juego')}>Jugar a ser Lito</button>}
    {acceso === 'cliente-error-juego' && <>
      <ModalInformativo mensaje="No se pudo comprobar la disponibilidad del juego." />
      <button type="button" onClick={() => void reintentarJuego()}>Reintentar juego</button>
    </>}
  </nav>;
  return <><button className="volver-menu" type="button" onClick={() => setSeccion('menu')}>Volver al menú</button>
    {seccion === 'citas' ? <MisCitas version={versionCitas} onCancelacion={onSolicitudFinalizada} /> : <Agenda onSolicitudFinalizada={onSolicitudFinalizada} versionCitas={versionCitas} />}
  </>;
}
