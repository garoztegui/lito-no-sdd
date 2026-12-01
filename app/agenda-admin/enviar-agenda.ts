'use server';

import nodemailer from 'nodemailer';
import { accesoAdministrador } from './clientes/acceso';
import { cargarCitasExportacion } from './exportar/consultas';
import { periodoExportacion } from './planilla-agenda';

const fechaLocal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Montevideo', year: 'numeric', month: '2-digit', day: '2-digit' });
const horaLocal = new Intl.DateTimeFormat('es-UY', { timeZone: 'America/Montevideo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const diaFormato = new Intl.DateTimeFormat('es-UY', { timeZone: 'UTC', day: 'numeric', month: 'long' });
const mesFormato = new Intl.DateTimeFormat('es-UY', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const escapar = (valor: unknown) => String(valor ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export async function enviarAgenda(): Promise<{ error: boolean }> {
  try {
    const acceso = await accesoAdministrador();
    if (acceso.estado !== 'autorizado') return { error: true };
    const { data: { user }, error } = await acceso.supabase.auth.getUser();
    if (error || !user?.email) return { error: true };
    const periodo = periodoExportacion(new Date());
    const citas = await cargarCitasExportacion(acceso.supabase, periodo.desde.slice(0, 7) + '-01');
    if (!citas) return { error: true };
    citas.sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
    const tablas = periodo.meses.map(mes => {
      const dia = new Date(mes);
      const filas: string[] = [];
      while (dia.getUTCMonth() === mes.getUTCMonth()) {
        const fecha = dia.toISOString().slice(0, 10);
        if (fecha >= periodo.desde && fecha <= periodo.hasta) {
          filas.push('<tr><th colspan="4" style="background-color:#e9e9e9;text-align:left">' + escapar(diaFormato.format(dia)) + '</th></tr>');
          const delDia = citas.filter(cita => fechaLocal.format(new Date(cita.inicio)) === fecha);
          if (!delDia.length) filas.push('<tr><td colspan="4">sin citas para este dia</td></tr>');
          for (const cita of delDia) filas.push('<tr>' + [horaLocal.format(new Date(cita.inicio)), cita.nombre, cita.servicio, cita.estado].map(valor => '<td>' + escapar(valor) + '</td>').join('') + '</tr>');
        }
        dia.setUTCDate(dia.getUTCDate() + 1);
      }
      return '<h2>' + escapar(mesFormato.format(mes)) + '</h2><table border="1" cellpadding="6" cellspacing="0"><thead><tr><th>Hora</th><th>Nombre</th><th>Servicio</th><th>Estado</th></tr></thead><tbody>' + filas.join('') + '</tbody></table>';
    }).join('');
    const usuario = process.env.GMAIL_USER;
    const contrasena = process.env.GMAIL_APP_PASSWORD;
    const smtpLocal = process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_SUPABASE_URL === 'http://127.0.0.1:57521' && process.env.LOCAL_SMTP_PORT;
    if (!smtpLocal && (!usuario || !contrasena)) return { error: true };
    const transporte = smtpLocal
      ? nodemailer.createTransport({ host: '127.0.0.1', port: Number(smtpLocal), secure: false, ignoreTLS: true, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 10000 })
      : nodemailer.createTransport({ service: 'gmail', auth: { user: usuario, pass: contrasena }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 10000 });
    await transporte.sendMail({ from: { name: 'LITO masajes & fisioterapia', address: usuario || 'lito@example.test' }, to: user.email, subject: 'Agenda de los próximos tres meses', html: '<h1>Agenda</h1>' + tablas });
    return { error: false };
  } catch {
    return { error: true };
  }
}
