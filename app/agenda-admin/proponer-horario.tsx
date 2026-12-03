'use client';

import { useState, type ReactNode } from 'react';
import ModalInformativo from '../modal-informativo';
import SelectorHorario from '../selector-horario';
import { proponerHorario } from './actions';
import { EsperaFormulario } from '../espera-accion';

export default function ProponerHorario({ children, fechaAnterior = '', error = '', diaAgenda = '' }: { children: ReactNode; fechaAnterior?: string; error?: string; diaAgenda?: string }) {
  const [horario, setHorario] = useState('');
  const [mensajeError, setMensajeError] = useState(error);
  const [abierto, setAbierto] = useState(Boolean(error));
  if (!abierto) return <button type="button" onClick={() => setAbierto(true)}>Proponer otro horario</button>;
  return <form action={proponerHorario}>
    <EsperaFormulario />
    {children}
    <input type="hidden" name="nuevoInicioLocal" value={horario} />
    <SelectorHorario onChange={setHorario} initialValue={fechaAnterior.slice(0, 10) || diaAgenda} />
    {mensajeError && <ModalInformativo mensaje={mensajeError} onCerrar={() => setMensajeError('')} />}
    <button type="submit" disabled={!horario}>Confirmar propuesta</button>
  </form>;
}
