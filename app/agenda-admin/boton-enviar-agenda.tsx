'use client';

import { useState } from 'react';
import ModalInformativo from '../modal-informativo';
import { enviarAgenda } from './enviar-agenda';

export default function BotonEnviarAgenda() {
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  async function enviar() {
    setEnviando(true);
    setMensaje('');
    try {
      const resultado = await enviarAgenda();
      setMensaje(resultado.error ? 'No se pudo enviar la agenda. Intentá nuevamente.' : 'La agenda se envió a tu correo.');
    } catch {
      setMensaje('No se pudo enviar la agenda. Intentá nuevamente.');
    } finally {
      setEnviando(false);
    }
  }
  return <><button type="button" disabled={enviando} onClick={enviar}>{enviando ? 'Enviando...' : 'Enviar agenda a mi correo'}</button>{mensaje && <ModalInformativo mensaje={mensaje} onCerrar={() => setMensaje('')} />}</>;
}
