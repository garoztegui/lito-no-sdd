'use client';

import { useEffect, useId, useRef, useState } from 'react';

type Props = { mensaje: string; onCerrar?: () => void; tipo?: 'positivo' | 'negativo' };

export default function ModalInformativo({ mensaje, onCerrar, tipo }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const [cerrado, setCerrado] = useState('');

  useEffect(() => {
    if (!mensaje && dialogo.current?.open) dialogo.current.close();
    if (!mensaje || mensaje === cerrado) return;
    const frame = requestAnimationFrame(() => {
      if (dialogo.current && !dialogo.current.open) dialogo.current.showModal();
    });
    return () => cancelAnimationFrame(frame);
  }, [mensaje, cerrado]);

  function cerrar() {
    setCerrado(mensaje);
    dialogo.current?.close();
    onCerrar?.();
  }

  useEffect(() => {
    if (!mensaje) setCerrado('');
  }, [mensaje]);

  if (!mensaje) return null;
  const negativo = tipo ? tipo === 'negativo' : /\b(no|error|fall[oa]|bloquead[oa]|bloqueo|rechazad[oa]|cancelad[oa]|vencid[oa]|inválid[oa]|ocupad[oa]|coinciden)\b|ingresá|elegí|completá|ya existe|fuera de plazo/i.test(mensaje);
  return <dialog ref={dialogo} className="modal-informativo" aria-labelledby={titulo} onCancel={event => { event.preventDefault(); cerrar(); }}>
    <div className="modal-informativo-contenido">
      <div className="modal-informativo-texto">
        <h2 id={titulo}>Aviso</h2>
        <p>{mensaje}</p>
        <button type="button" onClick={cerrar}>Aceptar</button>
      </div>
      <img className="modal-informativo-lito" src={negativo ? '/images/lito-aviso-negativo.png' : '/images/lito-aviso-positivo.png'} alt="" />
    </div>
  </dialog>;
}
