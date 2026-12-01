'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { aceptarSolicitud, rechazarSolicitud } from './actions';
import CancelarCita from './cancelar-cita';
import ProponerHorario from './proponer-horario';
import ConfirmarCancelacion from '../confirmar-cancelacion';
import { EsperaFormulario } from '../espera-accion';

type Props = {
  citaId: string;
  nombre: string;
  estado: string;
  dia: string;
  desdePendientes?: boolean;
  fechaAnterior?: string;
  error?: string;
};

export default function GestionarCita({ citaId, nombre, estado, dia, desdePendientes = false, fechaAnterior, error }: Props) {
  const [abierto, setAbierto] = useState(Boolean(error));
  const [confirmarRechazo, setConfirmarRechazo] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const formularioRechazo = useRef<HTMLFormElement>(null);
  const titulo = useId();
  useEffect(() => { if (abierto) dialogo.current?.showModal(); }, [abierto]);
  const datosSolicitud = <>
    <input type="hidden" name="citaId" value={citaId} />
    <input type="hidden" name="diaAgenda" value={dia} />
    {desdePendientes && <input type="hidden" name="origen" value="pendientes" />}
  </>;

  return <>
    <button
      type="button"
      className={desdePendientes ? undefined : `estado-cita estado-${estado}`}
      aria-label={desdePendientes ? `Tomar acción para la cita de ${nombre}` : `Gestionar cita de ${nombre}, estado ${estado}`}
      aria-haspopup="dialog"
      onClick={() => setAbierto(true)}
    >{desdePendientes ? 'Tomar acción' : estado}</button>
    {abierto && <dialog ref={dialogo} className="modal-gestion" aria-labelledby={titulo} onClose={() => setAbierto(false)}>
      <h2 id={titulo}>Gestionar cita de {nombre}</h2>
      <p className="estado-gestion">Estado actual: <strong>{estado}</strong></p>
      {estado === 'pendiente' && <div className="acciones-agenda">
        <form className="accion-simple" action={aceptarSolicitud}>
          <EsperaFormulario />{datosSolicitud}
          <button type="submit">Aceptar solicitud</button>
        </form>
        <form className="accion-simple" ref={formularioRechazo} action={rechazarSolicitud}>
          <EsperaFormulario />{datosSolicitud}
          <button type="button" onClick={() => setConfirmarRechazo(true)}>Rechazar solicitud</button>
        </form>
        <ProponerHorario diaAgenda={dia} fechaAnterior={fechaAnterior} error={error}>{datosSolicitud}</ProponerHorario>
      </div>}
      {estado === 'confirmada' && <CancelarCita citaId={citaId} />}
      {estado === 'propuesta' && <p>Esperando respuesta del cliente.</p>}
      {confirmarRechazo && <ConfirmarCancelacion titulo="Confirmar rechazo" mensaje="¿Estás seguro de rechazar la solicitud?" onNo={() => setConfirmarRechazo(false)} onSi={() => { setConfirmarRechazo(false); formularioRechazo.current?.requestSubmit(); }} />}
      <button type="button" className="cerrar-gestion" onClick={() => dialogo.current?.close()}>Cerrar</button>
    </dialog>}
  </>;
}
