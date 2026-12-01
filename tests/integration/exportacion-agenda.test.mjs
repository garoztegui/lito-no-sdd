import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inflateRawSync } from 'node:zlib';
import { crearPlanillaAgenda, periodoExportacion } from '../../app/agenda-admin/planilla-agenda.ts';

function leerPlanilla(bytes) {
  const archivo = Buffer.from(bytes);
  const entradas = new Map();
  for (let offset = 0; archivo.readUInt32LE(offset) === 0x04034b50;) {
    const metodo = archivo.readUInt16LE(offset + 8);
    const largo = archivo.readUInt32LE(offset + 18);
    const largoNombre = archivo.readUInt16LE(offset + 26);
    const inicioNombre = offset + 30;
    const inicioDatos = inicioNombre + largoNombre + archivo.readUInt16LE(offset + 28);
    const nombre = archivo.toString('utf8', inicioNombre, inicioNombre + largoNombre);
    const contenido = archivo.subarray(inicioDatos, inicioDatos + largo);
    assert.ok(metodo === 0 || metodo === 8);
    entradas.set(nombre, (metodo === 8 ? inflateRawSync(contenido) : contenido).toString('utf8'));
    offset = inicioDatos + largo;
  }
  return entradas;
}

test('exporta los días del período inclusive en cuatro hojas de calendario', () => {
  const periodo = periodoExportacion(new Date('2027-12-01T01:00:00Z'));
  assert.equal(periodo.desde, '2027-11-30');
  assert.equal(periodo.hasta, '2028-02-29');

  const planilla = leerPlanilla(crearPlanillaAgenda(periodo, []));
  assert.deepEqual(
    [...planilla.get('xl/workbook.xml').matchAll(/<sheet name="([^"]+)"/g)].map(match => match[1]),
    ['noviembre de 2027', 'diciembre de 2027', 'enero de 2028', 'febrero de 2028'],
  );
  const noviembre = planilla.get('xl/worksheets/sheet1.xml');
  const diciembre = planilla.get('xl/worksheets/sheet2.xml');
  const febrero = planilla.get('xl/worksheets/sheet4.xml');
  assert.match(noviembre, />30 de noviembre</);
  assert.doesNotMatch(noviembre, />29 de noviembre</);
  assert.match(diciembre, />1 de diciembre</);
  assert.match(diciembre, />31 de diciembre</);
  assert.match(febrero, />29 de febrero</);
});

test('pone un cabezal gris por día y ordena las citas por hora local', () => {
  const periodo = periodoExportacion(new Date('2026-11-15T14:00:00Z'));
  const planilla = leerPlanilla(crearPlanillaAgenda(periodo, [
    { inicio: '2026-11-15T20:00:00Z', nombre: 'Laura <Pérez>', servicio: 'Cuerpo & espalda', estado: 'pendiente' },
    { inicio: '2026-11-15T10:00:00Z', nombre: '=Ana & Luis', servicio: 'Espalda', estado: 'Completada' },
    { inicio: '2026-11-15T01:00:00Z', nombre: 'Anterior', servicio: 'Espalda', estado: 'Completada' },
    { inicio: '2027-02-15T14:00:00Z', nombre: 'Última', servicio: 'Espalda', estado: 'confirmada' },
    { inicio: '2027-02-16T04:00:00Z', nombre: 'Fuera del periodo', servicio: 'Espalda', estado: 'confirmada' },
  ]));
  const noviembre = planilla.get('xl/worksheets/sheet1.xml');
  assert.match(noviembre, /<c r="A1" s="1" t="inlineStr"><is><t xml:space="preserve">15 de noviembre/);
  assert.match(noviembre, /<c r="D1" s="1"\/>/);
  assert.match(planilla.get('xl/styles.xml'), /<fgColor rgb="FFE9E9E9"/);
  assert.match(noviembre, />07:00<.*>=Ana &amp; Luis<.*>Espalda<.*>Completada<.*>17:00<.*>Laura &lt;Pérez&gt;<.*>Cuerpo &amp; espalda<.*>pendiente</s);
  assert.doesNotMatch(noviembre, /Anterior|<f[ >]/);
  const febrero = planilla.get('xl/worksheets/sheet4.xml');
  assert.match(febrero, />15 de febrero<.*>Última</s);
  assert.doesNotMatch(febrero, /16 de febrero|Fuera del periodo/);
});

test('escribe únicamente el mensaje indicado debajo de un día vacío', () => {
  const periodo = periodoExportacion(new Date('2026-11-29T14:00:00Z'));
  const planilla = leerPlanilla(crearPlanillaAgenda(periodo, []));
  const filas = [...planilla.get('xl/worksheets/sheet1.xml').matchAll(/<row r="\d+">.*?<\/row>/gs)].map(match => match[0]);
  assert.equal(filas.length, 4);
  assert.match(filas[1], /<row r="2"><c r="A2" t="inlineStr"><is><t xml:space="preserve">sin citas para este dia<\/t><\/is><\/c><\/row>/);
  assert.match(filas[3], />sin citas para este dia</);
});
