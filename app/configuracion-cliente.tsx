'use client';

import ModalInformativo from './modal-informativo';

import { createBrowserClient } from '@supabase/ssr';
import { useEffect, useState, type FormEvent } from 'react';
import { conLimite } from './limite';
import { useRouter } from 'next/navigation';
import ConfirmarCancelacion from './confirmar-cancelacion';
import { eliminarCuenta } from './eliminar-cuenta-actions';

type Perfil = { nombre: string; telefono: string; sexo: string };

export default function ConfiguracionCliente() {
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [email, setEmail] = useState('');
  const [id, setId] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [mensajeClave, setMensajeClave] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [version, setVersion] = useState(0);
  const [esCliente, setEsCliente] = useState(false);
  const [confirmarEliminacion, setConfirmarEliminacion] = useState(false);
  const [mensajeEliminacion, setMensajeEliminacion] = useState('');
  const router = useRouter();

  useEffect(() => {
    let vigente = true;
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    async function cargar() {
      try {
        const { data: { user }, error } = await conLimite(() => supabase.auth.getUser());
        if (error || !user) throw new Error('Sin sesión');
        const resultado = await conLimite(signal => supabase.from('perfiles').select('nombre,telefono,sexo,es_administrador').eq('id', user.id).abortSignal(signal).maybeSingle());
        if (resultado.error || !resultado.data) throw new Error('Sin perfil');
        if (vigente) { setId(user.id); setEmail(user.email ?? ''); setEsCliente(resultado.data.es_administrador === false); setPerfil({ nombre: resultado.data.nombre ?? '', telefono: resultado.data.telefono ?? '', sexo: resultado.data.sexo ?? 'Prefiero no especificar' }); setMensaje(''); }
      } catch { if (vigente) setMensaje('No se pudieron cargar tus datos.'); }
    }
    void cargar();
    return () => { vigente = false; };
  }, [version]);

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!perfil || ocupado) return;
    setOcupado(true); setMensaje('');
    try {
      const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
      const { data, error } = await supabase.from('perfiles').update({ nombre: perfil.nombre.trim(), telefono: perfil.telefono.trim(), sexo: perfil.sexo }).eq('id', id).select('id').maybeSingle();
      if (error || !data) throw new Error('No se actualizó');
      setMensaje('Datos actualizados.');
      window.dispatchEvent(new Event('perfil-actualizado'));
    } catch { setMensaje('No se pudieron guardar tus datos. Intentá nuevamente.'); }
    finally { setOcupado(false); }
  }

  async function confirmarBaja() {
    if (ocupado) return;
    setOcupado(true); setConfirmarEliminacion(false); setMensajeEliminacion('');
    try {
      const resultado = await eliminarCuenta();
      if (!resultado.ok) throw new Error('No se pudo eliminar la cuenta');
      router.replace('/'); router.refresh();
    } catch { setMensajeEliminacion('No se pudo eliminar la cuenta. Intentá nuevamente.'); }
    finally { setOcupado(false); }
  }

  async function cambiarClave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (ocupado) return;
    const formulario = event.currentTarget;
    const datos = new FormData(formulario);
    const clave = String(datos.get('nueva') ?? '');
    if (clave !== String(datos.get('confirmacion') ?? '')) { setMensajeClave('Las contraseñas no coinciden.'); return; }
    setOcupado(true); setMensajeClave('');
    try {
      const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
      const { error } = await supabase.auth.updateUser({ password: clave });
      if (error) throw error;
      formulario.reset();
      setMensajeClave('Contraseña guardada. Ya podés ingresar con tu email y contraseña.');
    } catch (error) {
      const claveDebil = typeof error === 'object' && error !== null && 'code' in error && error.code === 'weak_password';
      const motivos = claveDebil && 'reasons' in error && Array.isArray(error.reasons) ? error.reasons : [];
      const indicaciones = [
        motivos.includes('length') && 'Elegí una contraseña más larga.',
        motivos.includes('characters') && 'Combiná mayúsculas, minúsculas, números y símbolos.',
        motivos.includes('pwned') && 'Esa contraseña apareció en filtraciones. Elegí otra.',
      ].filter(Boolean).join(' ');
      setMensajeClave(claveDebil ? indicaciones || 'La contraseña no cumple los requisitos de seguridad. Elegí una más segura.' : 'No se pudo guardar la contraseña. Intentá nuevamente.');
    }
    finally { setOcupado(false); }
  }

  return <section className="configuracion-cliente" aria-label="Configuración">
    <h2>Configuración</h2>
    {!perfil ? <>{mensaje ? <><ModalInformativo mensaje={mensaje} /><button type="button" onClick={() => setVersion(valor => valor + 1)}>Reintentar</button></> : <p role="status">Cargando tus datos...</p>}</> : <>
      <form onSubmit={guardar}>
        <label>Email de la cuenta<input type="email" value={email} disabled /></label>
        <label>Nombre completo<input required value={perfil.nombre} onChange={event => setPerfil({ ...perfil, nombre: event.target.value })} /></label>
        <label>Teléfono<input type="tel" required value={perfil.telefono} onChange={event => setPerfil({ ...perfil, telefono: event.target.value })} /></label>
        <label>Sexo<select value={perfil.sexo} onChange={event => setPerfil({ ...perfil, sexo: event.target.value })}><option>Hombre</option><option>Mujer</option><option>Prefiero no especificar</option></select></label>
        <button type="submit" disabled={ocupado}>Guardar datos</button>
        {mensaje && <ModalInformativo mensaje={mensaje} onCerrar={() => setMensaje('')} />}
      </form>
      {esCliente && <section aria-labelledby="titulo-eliminar-cuenta">
        <h3 id="titulo-eliminar-cuenta">Eliminar cuenta</h3>
        <button type="button" disabled={ocupado} onClick={() => setConfirmarEliminacion(true)}>Eliminar cuenta</button>
        {mensajeEliminacion && <ModalInformativo mensaje={mensajeEliminacion} onCerrar={() => setMensajeEliminacion('')} />}
        {confirmarEliminacion && <ConfirmarCancelacion titulo="Eliminar cuenta" mensaje="Se eliminarán tu cuenta, tus datos personales y todas tus citas futuras. Las citas pasadas se conservarán sin tus datos. Esta acción no se puede deshacer. ¿Querés continuar?" onNo={() => setConfirmarEliminacion(false)} onSi={() => void confirmarBaja()} />}
      </section>}
      <form onSubmit={cambiarClave}>
        <h3>Crear o cambiar contraseña</h3>
        <p>Usá al menos 6 caracteres.</p>
        <label>Nueva contraseña<input name="nueva" type="password" autoComplete="new-password" minLength={6} required /></label>
        <label>Confirmar nueva contraseña<input name="confirmacion" type="password" autoComplete="new-password" minLength={6} required /></label>
        <button type="submit" disabled={ocupado}>Guardar contraseña</button>
        {mensajeClave && <ModalInformativo mensaje={mensajeClave} onCerrar={() => setMensajeClave('')} />}
      </form>
    </>}
  </section>;
}
