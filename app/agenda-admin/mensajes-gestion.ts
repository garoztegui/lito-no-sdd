const mensajes: Record<string, string> = {
  aceptada: 'Solicitud aceptada. La cita quedó confirmada.',
  rechazada: 'Solicitud rechazada. El horario vuelve a estar disponible.',
  propuesta: 'Propuesta de horario registrada.',
  horario_ocupado: 'El horario elegido no está disponible. Elegí otro.',
  cancelada: 'La solicitud venció y se canceló. El horario quedó disponible.',
  ya_resuelta: 'La solicitud ya no está pendiente. Actualizá la agenda.',
  error: 'No se pudo actualizar la solicitud. Intentá nuevamente.',
};

export function mensajeGestion(resultado?: string) {
  if (typeof resultado === 'string' && Object.hasOwn(mensajes, resultado)) return mensajes[resultado];
}
