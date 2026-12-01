import { accesoAdministrador } from '../clientes/acceso';
import { crearPlanillaAgenda, periodoExportacion } from '../planilla-agenda';
import { cargarCitasExportacion } from './consultas';

const cabecerasPrivadas = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  const acceso = await accesoAdministrador();
  if (acceso.estado !== 'autorizado') {
    const estado = { sin_sesion: 401, sin_acceso: 403, error: 503 }[acceso.estado];
    return new Response('Se requiere acceso de administrador para descargar la agenda.', {
      status: estado, headers: cabecerasPrivadas,
    });
  }

  const periodo = periodoExportacion(new Date());
  const citas = await cargarCitasExportacion(acceso.supabase, periodo.desde.slice(0, 7) + '-01');
  if (!citas) {
    return new Response('No se pudo descargar la agenda. Intentá nuevamente.', {
      status: 503, headers: cabecerasPrivadas,
    });
  }

  return new Response(new Uint8Array(crearPlanillaAgenda(periodo, citas)), {
    headers: {
      ...cabecerasPrivadas,
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="agenda-' + periodo.desde + '.xlsx"',
    },
  });
}
