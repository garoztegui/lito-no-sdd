import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearRecorrido } from '../../app/recorrido-salto.mjs';

test('el azar cambia la cantidad, el orden y la separación de los encuentros', () => {
  const corto = crearRecorrido(15000, () => 0.95);
  const largo = crearRecorrido(15000, () => 0.05);
  assert.ok(corto.length < largo.length);
  assert.equal(corto[0].tipo, 'persona');
  assert.equal(largo[0].tipo, 'obstaculo');
  assert.notEqual(corto[1].cuando - corto[0].cuando, largo[1].cuando - largo[0].cuando);
  for (const recorrido of [corto, largo]) {
    assert.deepEqual(new Set(recorrido.map(e => e.tipo)), new Set(['persona', 'obstaculo']));
    assert.ok(recorrido.every(e => e.cuando < 15000));
    const intervalos = recorrido.slice(1).map((e, i) => e.cuando - recorrido[i].cuando);
    assert.ok(Math.min(...intervalos) >= 1200);
    assert.ok(intervalos.at(-1) < intervalos[0]);
  }
});
