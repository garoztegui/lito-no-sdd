import BotonVolver from '../../boton-volver';
import ModalInformativo from '../../modal-informativo';
import { accesoAdministrador } from '../clientes/acceso';
import GestionarCita from '../gestionar-cita';
import { mensajeGestion } from '../mensajes-gestion';

type CitaPendiente = { id: string; inicio: string; nombre: string; servicio: string };

const titulo = 'Citas pendientes de aprobación';
const fecha = new Intl.DateTimeFormat('es-UY', { timeZone: 'America/Montevideo', dateStyle: 'short' });
const fechaIso = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Montevideo', year: 'numeric', month: '2-digit', day: '2-digit' });
const hora = new Intl.DateTimeFormat('es-UY', {
  timeZone: 'America/Montevideo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

type Parametros = { resultado?: string; citaId?: string; nuevoInicioLocal?: string };

export default async function CitasPendientes({ searchParams }: { searchParams: Promise<Parametros> }) {
  const acceso = await accesoAdministrador();
  if (acceso.estado !== 'autorizado') {
    const mensajes = {
      sin_sesion: 'Ingresá con una cuenta de administrador para consultar las citas pendientes.',
      sin_acceso: 'No tenés acceso a esta sección.',
      error: 'No se pudo comprobar el acceso. Intentá nuevamente.',
    };
    return <main className="container">
      <h1>{titulo}</h1>
      {acceso.estado === 'error' ? <ModalInformativo mensaje={mensajes.error} /> : <p>{mensajes[acceso.estado]}</p>}
      <BotonVolver href="/">Volver al inicio</BotonVolver>
    </main>;
  }

  const citas: CitaPendiente[] = [];
  let error = false;
  const porPagina = 500;
  for (let desde = 0; ; desde += porPagina) {
    const resultado = await acceso.supabase.rpc('agenda_administrador')
      .select('id,inicio,nombre,servicio').eq('estado', 'pendiente')
      .order('inicio').order('id').range(desde, desde + porPagina - 1);
    if (resultado.error || !Array.isArray(resultado.data)) {
      error = true;
      break;
    }
    citas.push(...resultado.data);
    if (resultado.data.length < porPagina) break;
  }

  const parametros = await searchParams;
  const mensaje = mensajeGestion(parametros.resultado);
  const citaConConflicto = parametros.resultado === 'horario_ocupado' ? parametros.citaId : undefined;

  return <main className="container">
    <h1>{titulo}</h1>
    <BotonVolver href="/agenda-admin">Volver a administración</BotonVolver>
    {mensaje && !citaConConflicto && <ModalInformativo mensaje={mensaje} />}
    <section className="lista-clientes" aria-label={titulo}>
      {error ? <>
        <ModalInformativo mensaje="No se pudieron cargar las citas pendientes. Intentá nuevamente." />
        <a href="/agenda-admin/pendientes">Reintentar</a>
      </> : citas.length === 0 ? <p>No hay citas pendientes de aprobación</p> :
        <div className="tabla-clientes-contenedor" tabIndex={0} role="region" aria-label="Desplazar tabla de citas pendientes">
          <table className="tabla-clientes" aria-label={titulo}>
            <thead><tr><th scope="col">Fecha</th><th scope="col">Hora</th><th scope="col">Nombre completo</th><th scope="col">Servicio</th><th scope="col">Acción</th></tr></thead>
            <tbody>{citas.map(cita => <tr key={cita.id}>
              <td>{fecha.format(new Date(cita.inicio))}</td>
              <td><time dateTime={cita.inicio}>{hora.format(new Date(cita.inicio))}</time></td>
              <td>{cita.nombre}</td>
              <td>{cita.servicio}</td>
              <td>
                <GestionarCita
                  key={citaConConflicto === cita.id ? parametros.nuevoInicioLocal : parametros.resultado}
                  citaId={cita.id}
                  nombre={cita.nombre}
                  estado="pendiente"
                  dia={fechaIso.format(new Date(cita.inicio))}
                  desdePendientes
                  error={citaConConflicto === cita.id ? mensaje : undefined}
                  fechaAnterior={citaConConflicto === cita.id ? parametros.nuevoInicioLocal : undefined}
                />
              </td>
            </tr>)}</tbody>
          </table>
        </div>}
    </section>
  </main>;
}
