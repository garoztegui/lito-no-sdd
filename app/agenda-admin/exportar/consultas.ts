import type { SupabaseClient } from '@supabase/supabase-js';
import type { CitaPlanilla } from '../planilla-agenda';

async function cargarPaginas<T>(consultar: (desde: number, hasta: number) =>
  PromiseLike<{ data: T[] | T | null; error: unknown }>) {
  const filas: T[] = [];
  const porPagina = 500;
  for (let desde = 0; ; desde += porPagina) {
    const resultado = await consultar(desde, desde + porPagina - 1);
    if (resultado.error || !Array.isArray(resultado.data)) return null;
    filas.push(...resultado.data);
    if (resultado.data.length < porPagina) return filas;
  }
}

export async function cargarCitasExportacion(supabase: SupabaseClient, mes: string) {
  const [activas, completadas] = await Promise.all([
    cargarPaginas<CitaPlanilla>((desde, hasta) => supabase.rpc('agenda_administrador')
      .select('id,inicio,nombre,servicio,estado').order('inicio').order('id').range(desde, hasta)),
    cargarPaginas<Omit<CitaPlanilla, 'estado'>>((desde, hasta) =>
      supabase.rpc('agenda_completadas', { p_mes: mes })
        .select('id,inicio,nombre,servicio').order('inicio').order('id').range(desde, hasta)),
  ]);
  if (!activas || !completadas) return null;

  return [...activas, ...completadas.map(cita => ({ ...cita, estado: 'Completada' }))];
}
