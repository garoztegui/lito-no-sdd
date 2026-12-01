/** @param {number} duracion */
export function crearRecorrido(duracion, azar = Math.random) {
  const encuentros = [];
  let personasSeguidas = 0;
  let obstaculosSeguidos = 0;
  let cuando = 500 + azar() * 650;
  while (cuando < duracion) {
    const eleccion = azar();
    const progreso = cuando / duracion;
    const esObstaculo = personasSeguidas >= 4 ||
      (obstaculosSeguidos < 2 && eleccion < 0.38 - progreso * 0.12);
    encuentros.push({ cuando, tipo: esObstaculo ? 'obstaculo' : 'persona' });
    personasSeguidas = esObstaculo ? 0 : personasSeguidas + 1;
    obstaculosSeguidos = esObstaculo ? obstaculosSeguidos + 1 : 0;
    cuando += 1200 + (1 - progreso) * 650 + azar() * 950;
  }
  return encuentros;
}
