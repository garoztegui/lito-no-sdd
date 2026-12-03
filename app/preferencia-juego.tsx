'use client';

import ModalInformativo from './modal-informativo';

import { createBrowserClient } from '@supabase/ssr';
import { useEffect, useState } from 'react';
import { conLimite } from './limite';

export default function PreferenciaJuego() {
  const [habilitado, setHabilitado] = useState<boolean | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    async function cargar() {
      try {
        const resultado = await conLimite(signal => supabase.from('configuracion_juego')
          .select('habilitado_usuarios').abortSignal(signal).single());
        if (resultado.error || typeof resultado.data?.habilitado_usuarios !== 'boolean') throw new Error();
        if (vigente) setHabilitado(resultado.data.habilitado_usuarios);
      } catch {
        if (vigente) setError('No se pudo cargar la configuración del juego.');
      }
    }
    void cargar();
    return () => { vigente = false; };
  }, []);

  async function guardar(valor: boolean) {
    if (guardando) return;
    setGuardando(true);
    setError('');
    try {
      const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
      const resultado = await conLimite(signal => supabase.from('configuracion_juego')
        .update({ habilitado_usuarios: valor }).eq('id', true)
        .select('habilitado_usuarios').abortSignal(signal).single());
      if (resultado.error || resultado.data?.habilitado_usuarios !== valor) throw new Error();
      setHabilitado(valor);
    } catch {
      setError('No se pudo guardar la configuración del juego. Intentá nuevamente.');
    } finally {
      setGuardando(false);
    }
  }

  return <>
    {habilitado !== null && <label className="configuracion-aplicacion-opcion">
      <input type="checkbox" checked={habilitado} disabled={guardando} onChange={evento => void guardar(evento.target.checked)} />
      Habilitar juego a los usuarios
    </label>}
    {error && <ModalInformativo mensaje={error} onCerrar={() => setError('')} />}
  </>;
}
