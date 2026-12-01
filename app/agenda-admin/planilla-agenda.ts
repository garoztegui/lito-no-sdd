import { deflateRawSync } from 'node:zlib';

export type CitaPlanilla = { inicio: string; nombre: string; servicio: string; estado: string };

const formatoLocal = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Montevideo', year: 'numeric', month: '2-digit', day: '2-digit',
});
const formatoHora = new Intl.DateTimeFormat('es-UY', {
  timeZone: 'America/Montevideo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const formatoDia = new Intl.DateTimeFormat('es-UY', { timeZone: 'UTC', day: 'numeric', month: 'long' });
const formatoMes = new Intl.DateTimeFormat('es-UY', { timeZone: 'UTC', month: 'long', year: 'numeric' });

function fechaISO(fecha: Date) {
  return fecha.toISOString().slice(0, 10);
}

export function periodoExportacion(fecha: Date) {
  const desde = formatoLocal.format(fecha);
  const [anio, mes, dia] = desde.split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(anio, mes + 3, 0)).getUTCDate();
  const hasta = fechaISO(new Date(Date.UTC(anio, mes + 2, Math.min(dia, ultimoDia))));
  const meses = Array.from({ length: 4 }, (_, indice) => new Date(Date.UTC(anio, mes - 1 + indice, 1)));
  return { desde, hasta, meses };
}

const hojaNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relacionNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const paqueteNS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const tipoLibro = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const prefijoXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const caracteresXml: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
};
const columnas = ['A', 'B', 'C', 'D'];

function textoXml(texto: string) {
  return texto.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[&<>"']/g, caracter => caracteresXml[caracter]);
}

function celda(ref: string, texto: string, estilo = '') {
  return '<c r="' + ref + '"' + estilo + ' t="inlineStr"><is><t xml:space="preserve">'
    + textoXml(texto) + '</t></is></c>';
}

const estilos = '<styleSheet xmlns="' + hojaNS + '">'
  + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>'
  + '<font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
  + '<fills count="3"><fill><patternFill patternType="none"/></fill>'
  + '<fill><patternFill patternType="gray125"/></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFE9E9E9"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  + '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>'
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

function crearHoja(mes: Date, periodo: ReturnType<typeof periodoExportacion>, citasPorDia: Map<string, CitaPlanilla[]>) {
  const filas: string[] = [];
  const dia = new Date(mes);
  const mesHoja = mes.getUTCMonth();
  while (dia.getUTCMonth() === mesHoja) {
    const fecha = fechaISO(dia);
    if (fecha >= periodo.desde && fecha <= periodo.hasta) {
      const numero = filas.length + 1;
      const encabezado = celda('A' + numero, formatoDia.format(dia), ' s="1"');
      const fondo = columnas.slice(1).map(columna => '<c r="' + columna + numero + '" s="1"/>').join('');
      filas.push('<row r="' + numero + '">' + encabezado + fondo + '</row>');
      const citasDelDia = citasPorDia.get(fecha) ?? [];
      const datos = citasDelDia.length ? citasDelDia.map(cita => [
        formatoHora.format(new Date(cita.inicio)), cita.nombre, cita.servicio, cita.estado,
      ]) : [['sin citas para este dia']];
      for (const datosFila of datos) {
        const numeroFila = filas.length + 1;
        const celdas = datosFila.map((texto, indice) => celda(columnas[indice] + numeroFila, texto)).join('');
        filas.push('<row r="' + numeroFila + '">' + celdas + '</row>');
      }
    }
    dia.setUTCDate(dia.getUTCDate() + 1);
  }
  const ancho = [12, 35, 30, 18].map((valor, i) =>
    '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + valor + '" customWidth="1"/>').join('');
  return '<worksheet xmlns="' + hojaNS + '"><cols>' + ancho + '</cols><sheetData>' + filas.join('') + '</sheetData></worksheet>';
}

export function crearPlanillaAgenda(periodo: ReturnType<typeof periodoExportacion>, citas: readonly CitaPlanilla[]) {
  const citasPorDia = new Map<string, CitaPlanilla[]>();
  for (const cita of [...citas].sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio))) {
    const fecha = formatoLocal.format(new Date(cita.inicio));
    if (fecha < periodo.desde || fecha > periodo.hasta) continue;
    const anteriores = citasPorDia.get(fecha);
    if (anteriores) anteriores.push(cita);
    else citasPorDia.set(fecha, [cita]);
  }

  const hojas = periodo.meses.map((mes, indice) => ({
    mes, numero: indice + 1, ruta: 'worksheets/sheet' + (indice + 1) + '.xml',
  }));
  const tiposHoja = hojas.map(hoja =>
    '<Override PartName="/xl/' + hoja.ruta + '" ContentType="' + tipoLibro + '.worksheet+xml"/>').join('');
  const nombresHoja = hojas.map(({ mes, numero }) =>
    '<sheet name="' + textoXml(formatoMes.format(mes)) + '" sheetId="' + numero + '" r:id="rId' + numero + '"/>').join('');
  const relacionesHoja = hojas.map(({ ruta, numero }) =>
    '<Relationship Id="rId' + numero + '" Type="' + relacionNS + '/worksheet" Target="' + ruta + '"/>').join('');

  return empaquetarXml([
    ['[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="' + tipoLibro + '.sheet.main+xml"/>'
      + '<Override PartName="/xl/styles.xml" ContentType="' + tipoLibro + '.styles+xml"/>' + tiposHoja + '</Types>'],
    ['_rels/.rels', '<Relationships xmlns="' + paqueteNS + '"><Relationship Id="rId1" Type="'
      + relacionNS + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<workbook xmlns="' + hojaNS + '" xmlns:r="' + relacionNS + '"><sheets>'
      + nombresHoja + '</sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<Relationships xmlns="' + paqueteNS + '">' + relacionesHoja
      + '<Relationship Id="rIdEstilos" Type="' + relacionNS + '/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', estilos],
    ...hojas.map(({ mes, ruta }): [string, string] => ['xl/' + ruta, crearHoja(mes, periodo, citasPorDia)]),
  ]);
}

function crc32(datos: Buffer) {
  let crc = 0xffffffff;
  for (const byte of datos) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// XLSX stores these XML parts in a ZIP. Each local record has a central-directory entry.
function empaquetarXml(entradas: [string, string][]) {
  const archivos: Buffer[] = [];
  const directorio: Buffer[] = [];
  let posicion = 0;
  for (const [ruta, contenido] of entradas) {
    const nombre = Buffer.from(ruta);
    const datos = Buffer.from(prefijoXml + contenido);
    const comprimido = deflateRawSync(datos);
    const metadatos = Buffer.alloc(26);
    metadatos.writeUInt16LE(20, 0);
    metadatos.writeUInt16LE(8, 4); // DEFLATE
    metadatos.writeUInt16LE(33, 8); // January 1, 1980 in DOS date format
    metadatos.writeUInt32LE(crc32(datos), 10);
    metadatos.writeUInt32LE(comprimido.length, 14);
    metadatos.writeUInt32LE(datos.length, 18);
    metadatos.writeUInt16LE(nombre.length, 22);

    const cabeceraLocal = Buffer.alloc(30);
    cabeceraLocal.writeUInt32LE(0x04034b50);
    metadatos.copy(cabeceraLocal, 4);
    archivos.push(cabeceraLocal, nombre, comprimido);

    const cabeceraCentral = Buffer.alloc(46);
    cabeceraCentral.writeUInt32LE(0x02014b50);
    cabeceraCentral.writeUInt16LE(20, 4);
    metadatos.copy(cabeceraCentral, 6);
    cabeceraCentral.writeUInt32LE(posicion, 42);
    directorio.push(cabeceraCentral, nombre);
    posicion += cabeceraLocal.length + nombre.length + comprimido.length;
  }
  const central = Buffer.concat(directorio);
  const cierre = Buffer.alloc(22);
  cierre.writeUInt32LE(0x06054b50);
  cierre.writeUInt16LE(entradas.length, 8);
  cierre.writeUInt16LE(entradas.length, 10);
  cierre.writeUInt32LE(central.length, 12);
  cierre.writeUInt32LE(posicion, 16);
  return Buffer.concat([...archivos, central, cierre]);
}
