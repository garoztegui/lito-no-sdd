'use client';

import { createBrowserClient } from '@supabase/ssr';
import { useEffect, useRef, useState } from 'react';
import { conLimite } from './limite';
import ConfirmarCancelacion from './confirmar-cancelacion';
import EsperaAccion from './espera-accion';
import { horas, usePlazos } from './plazos';
import ModalInformativo from './modal-informativo';

type Cita = { id: string; inicio: string; servicio: string; estado: string };
const formato = new Intl.DateTimeFormat('es-UY', {
  timeZone: 'America/Montevideo', dateStyle: 'long', timeStyle: 'short', hourCycle: 'h23',
});

function AvisoCancelacion({ cerrar, plazo }: { cerrar: () => void; plazo: number }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  return <dialog ref={dialogo} aria-labelledby="titulo-aviso-cancelacion" onCancel={event => { event.preventDefault(); cerrar(); }}>
    <h2 id="titulo-aviso-cancelacion">Cancelación no disponible</h2>
    <p>Ya no podés cancelar esta cita: faltan {horas(plazo)} o menos.</p>
    <div className="botones-confirmacion"><button type="button" onClick={cerrar} autoFocus>Cerrar</button></div>
  </dialog>;
}

export default function MisCitas({ version, onCancelacion }: { version: number; onCancelacion: () => void }) {
  const { plazos, error: errorPlazos } = usePlazos();
  const [citas, setCitas] = useState<Cita[]>([]);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'error'>('cargando');
  const [intento, setIntento] = useState(0);
  const [ahora, setAhora] = useState<number | null>(null);
  const [respuesta, setRespuesta] = useState<string | null>(null);
  const [respondiendo, setRespondiendo] = useState(false);
  const [confirmacion, setConfirmacion] = useState<{ id: string; rechazo: boolean } | null>(null);
  const [avisoCancelacion, setAvisoCancelacion] = useState(false);
  const [filtro, setFiltro] = useState('todos');

  async function cancelar(citaId: string) {
    setRespondiendo(true);
    setRespuesta(null);
    try {
      const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
      const { data, error } = await supabase.rpc('cancelar_cita_cliente', { p_cita_id: citaId });
      if (error) throw error;
      if (data === 'fuera_de_plazo') setAvisoCancelacion(true);
      else setRespuesta(data === 'cancelada' ? 'La cita quedó cancelada.' : 'La cita ya no está disponible para cancelar.');
      if (data === 'cancelada') onCancelacion();
      setIntento(valor => valor + 1);
    } catch {
      setRespuesta('No se pudo cancelar la cita. Intentá nuevamente.');
    } finally {
      setRespondiendo(false);
    }
  }

  async function responder(citaId: string, decision: 'aceptar' | 'rechazar') {
    setRespondiendo(true);
    setRespuesta(null);
    try {
      const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
      const { data, error } = await supabase.rpc('responder_propuesta', { p_cita_id: citaId, p_decision: decision });
      if (error) throw error;
      setRespuesta(data === 'confirmada' ? 'La cita quedó confirmada.' : data === 'cancelada' ? 'La cita quedó cancelada.' : 'La propuesta ya no está vigente.');
      setIntento(valor => valor + 1);
    } catch {
      setRespuesta('No se pudo responder la propuesta. Intentá nuevamente.');
    } finally {
      setRespondiendo(false);
    }
  }

  useEffect(() => {
    setAhora(Date.now());
  }, []);

  useEffect(() => {
    let vigente = true;
    const controlador = new AbortController();
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    setEstado('cargando');

    async function cargar() {
      const resultado: Cita[] = [];
      const porPagina = 500;
      for (let desde = 0; ; desde += porPagina) {
        const { data, error } = await conLimite(signal => supabase.from('citas')
          .select('id,inicio,servicio,estado').order('inicio', { ascending: false })
          .range(desde, desde + porPagina - 1).abortSignal(signal), controlador);
        if (error) throw error;
        if (!vigente) return;
        resultado.push(...(data ?? []));
        if ((data ?? []).length < porPagina) break;
      }
      if (vigente) { setCitas(resultado); setEstado('listo'); }
    }

    cargar().catch(() => { if (vigente) setEstado('error'); });
    return () => { vigente = false; controlador.abort(); };
  }, [version, intento]);

  useEffect(() => {
    const instanteActual = Date.now();
    const vencimientos = citas
      .filter(cita => cita.estado === 'pendiente' || cita.estado === 'propuesta')
      .map(cita => Date.parse(cita.inicio) - (plazos?.reserva ?? 0) * 60 * 60 * 1000);
    const proximoVencimiento = [...vencimientos, ...citas.map(cita => Date.parse(cita.inicio))]
      .filter(vencimiento => vencimiento > instanteActual)
      .sort((a, b) => a - b)[0];
    if (proximoVencimiento === undefined) return;

    const demora = Math.min(
      Math.max(proximoVencimiento - instanteActual + 1, 0),
      2_147_483_647,
    );
    const temporizador = setTimeout(() => setAhora(Date.now()), demora);
    return () => clearTimeout(temporizador);
  }, [citas, ahora, plazos]);

  const estadoVisible = (cita: Cita) => ahora !== null && (cita.estado === 'pendiente' || cita.estado === 'propuesta')
    && Date.parse(cita.inicio) <= ahora + (plazos?.reserva ?? 0) * 60 * 60 * 1000 ? 'cancelada' : cita.estado;
  const citasFiltradas = citas.filter(cita => filtro === 'todos' || estadoVisible(cita) === filtro)
    .sort((a, b) => {
      const inicioA = Date.parse(a.inicio);
      const inicioB = Date.parse(b.inicio);
      const futuraA = inicioA > (ahora ?? 0);
      const futuraB = inicioB > (ahora ?? 0);
      if (futuraA !== futuraB) return futuraA ? -1 : 1;
      return futuraA ? inicioA - inicioB : inicioB - inicioA;
    });

  return <section className="mis-citas" aria-labelledby="titulo-mis-citas">
    {respondiendo && <EsperaAccion />}
    <h2 id="titulo-mis-citas">Mis citas</h2>
    <label>Filtrar por estado<select value={filtro} onChange={event => setFiltro(event.target.value)}>
      <option value="todos">Todos</option><option value="pendiente">Pendiente</option><option value="confirmada">Confirmada</option><option value="propuesta">Propuesta</option><option value="cancelada">Cancelada</option><option value="rechazada">Rechazada</option>
    </select></label>
    {respuesta && <ModalInformativo mensaje={respuesta} onCerrar={() => setRespuesta(null)} />}
    {errorPlazos ? <ModalInformativo mensaje="No se pudieron cargar los plazos." /> : !plazos ? <p role="status">Cargando plazos...</p> : estado === 'cargando' ? <p role="status">Cargando tus citas...</p> :
      estado === 'error' ? <><ModalInformativo mensaje="No se pudieron cargar tus citas." /><button type="button" aria-label="Reintentar cargar mis citas" onClick={() => setIntento(valor => valor + 1)}>Reintentar</button></> :
      citas.length === 0 ? <p>Todavía no tenés citas.</p> : citasFiltradas.length === 0 ? <p>No hay citas con este estado.</p> :
      <ul>{citasFiltradas.map(cita => {
        const estadoActual = estadoVisible(cita);
        return <li key={cita.id}>
          <h3>{cita.servicio}</h3>
          <p><time dateTime={cita.inicio}>{formato.format(new Date(cita.inicio))}</time> (Montevideo)</p>
          <p>Estado: <strong>{estadoActual.charAt(0).toUpperCase() + estadoActual.slice(1)}</strong></p>
          {(estadoActual === 'pendiente' || estadoActual === 'confirmada') && ahora !== null && Date.parse(cita.inicio) > ahora &&
            <button type="button" disabled={respondiendo} onClick={() => {
              if (cita.estado === 'confirmada' && Date.parse(cita.inicio) <= Date.now() + (plazos?.cancelacion ?? 0) * 60 * 60 * 1000) setAvisoCancelacion(true);
              else setConfirmacion({ id: cita.id, rechazo: false });
            }}>Cancelar cita</button>}
          {estadoActual === 'propuesta' && <div className="acciones-cita">
            <button type="button" disabled={respondiendo} onClick={() => responder(cita.id, 'aceptar')}>Aceptar propuesta</button>
            <button type="button" disabled={respondiendo} onClick={() => setConfirmacion({ id: cita.id, rechazo: true })}>Rechazar propuesta</button>
          </div>}
        </li>;
      })}</ul>}
    {confirmacion && <ConfirmarCancelacion mensaje={confirmacion.rechazo ? '¿Estás seguro de rechazar la propuesta y cancelar la cita?' : '¿Estás seguro de cancelar la cita?'}
      onNo={() => setConfirmacion(null)} onSi={() => { const { id, rechazo } = confirmacion; setConfirmacion(null); void (rechazo ? responder(id, 'rechazar') : cancelar(id)); }} />}
    {avisoCancelacion && <AvisoCancelacion plazo={plazos?.cancelacion ?? 0} cerrar={() => setAvisoCancelacion(false)} />}
  </section>;
}
