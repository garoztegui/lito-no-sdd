'use client';

import { useEffect, useRef, useState } from 'react';
import { crearRecorrido } from './recorrido-salto.mjs';
import './saltar-contracturados.css';

type Contracturado = { id: number; x: number; superado: boolean };
type Obstaculo = { id: number; x: number };
type Partida = {
  inicio: number;
  ultimo: number;
  recorrido: ReturnType<typeof crearRecorrido>;
  salto: number | null;
  puntos: number;
  siguienteId: number;
  contracturados: Contracturado[];
  obstaculos: Obstaculo[];
};

const DURACION = 15000;
const SALTO = 900;
const POSICION_LITO = 22;
const ANCHO_PERSONA = 6;
const ANCHO_LITO = 6;
const ANCHO_OBSTACULO = 7;

export default function SaltarContracturados() {
  const [estado, setEstado] = useState<'inicio' | 'jugando' | 'terminado'>('inicio');
  const [segundos, setSegundos] = useState(15);
  const [puntos, setPuntos] = useState(0);
  const [altura, setAltura] = useState(0);
  const [personas, setPersonas] = useState<Contracturado[]>([]);
  const [obstaculos, setObstaculos] = useState<Obstaculo[]>([]);
  const [detenido, setDetenido] = useState(false);
  const partida = useRef<Partida | null>(null);

  function iniciar() {
    const ahora = performance.now();
    partida.current = { inicio: ahora, ultimo: ahora, recorrido: crearRecorrido(DURACION), salto: null, puntos: 0, siguienteId: 0, contracturados: [], obstaculos: [] };
    setSegundos(15);
    setPuntos(0);
    setAltura(0);
    setPersonas([]);
    setObstaculos([]);
    setDetenido(false);
    setEstado('jugando');
  }

  function saltar() {
    const juego = partida.current;
    if (juego && juego.salto === null) juego.salto = performance.now();
  }

  useEffect(() => {
    if (estado !== 'jugando') return;
    const teclado = (event: KeyboardEvent) => {
      if (event.code === 'Space' && !event.repeat) {
        event.preventDefault();
        saltar();
      }
    };
    window.addEventListener('keydown', teclado);
    let frame = 0;
    const actualizar = (ahora: number) => {
      const juego = partida.current;
      if (!juego) return;
      const transcurrido = Math.min(DURACION, ahora - juego.inicio);
      const dt = Math.min(100, ahora - juego.ultimo);
      juego.ultimo = ahora;
      const encuentro = juego.recorrido[juego.siguienteId];
      if (encuentro && transcurrido >= encuentro.cuando && transcurrido < DURACION) {
        const elemento = { id: juego.siguienteId++, x: 110 };
        if (encuentro.tipo === 'persona') juego.contracturados.push({ ...elemento, superado: false });
        else juego.obstaculos.push(elemento);
      }
      const avanceSalto = juego.salto === null ? 0 : (ahora - juego.salto) / SALTO;
      const elevacion = avanceSalto > 0 && avanceSalto < 1 ? Math.sin(Math.PI * avanceSalto) : 0;
      if (juego.salto !== null && avanceSalto >= 1) juego.salto = null;
      const velocidad = 27 + transcurrido / 1000 * 1.4;
      let frenado = false;
      for (const obstaculo of juego.obstaculos) {
        const limite = POSICION_LITO + ANCHO_LITO;
        const nuevaPosicion = obstaculo.x - velocidad * dt / 1000;
        if (obstaculo.x + ANCHO_OBSTACULO > POSICION_LITO && nuevaPosicion <= limite && elevacion < 0.53) {
          obstaculo.x = limite;
        } else {
          obstaculo.x = nuevaPosicion;
        }
        if (obstaculo.x === limite && elevacion < 0.53) frenado = true;
      }
      juego.obstaculos = juego.obstaculos.filter(obstaculo => obstaculo.x > -ANCHO_OBSTACULO);
      let choque = false;
      for (const persona of juego.contracturados) {
        persona.x -= velocidad * dt / 1000;
        if (persona.x < POSICION_LITO + ANCHO_LITO && persona.x + ANCHO_PERSONA > POSICION_LITO && elevacion < 0.53) choque = true;
        if (!persona.superado && persona.x + ANCHO_PERSONA < POSICION_LITO) {
          persona.superado = true;
          juego.puntos++;
        }
      }
      juego.contracturados = juego.contracturados.filter(persona => persona.x > -ANCHO_PERSONA);
      setPersonas(juego.contracturados.map(persona => ({ ...persona })));
      setObstaculos(juego.obstaculos.map(obstaculo => ({ ...obstaculo })));
      setDetenido(frenado);
      setAltura(elevacion);
      setPuntos(juego.puntos);
      setSegundos(Math.max(0, Math.ceil((DURACION - transcurrido) / 1000)));
      if (choque || transcurrido >= DURACION) {
        partida.current = null;
        setEstado('terminado');
        return;
      }
      frame = requestAnimationFrame(actualizar);
    };
    frame = requestAnimationFrame(actualizar);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('keydown', teclado); partida.current = null; };
  }, [estado]);

  return <section className="juego-lito" aria-label="Saltar contracturados">
    <h2>Saltar contracturados</h2>
    <p>Saltá a los contracturados y los obstáculos tocando la escena o con la barra espaciadora. Cada contracturado que saltes suma un punto. Tenés 15 segundos.</p>
    <div className="juego-marcador"><span>Tiempo: {segundos} s</span><span>Puntos: {puntos}</span></div>
    <button type="button" className="salto-escena" aria-label="Saltar" onClick={saltar} disabled={estado !== 'jugando'}>
      <span className="salto-lito" style={{ bottom: `${11 + altura * 36}%` }} />
      {personas.map(persona => <span key={persona.id} className="salto-contracturado" style={{ left: `${persona.x}%` }} aria-hidden="true" />)}
      {obstaculos.map(obstaculo => <span key={obstaculo.id} className="salto-obstaculo" style={{ left: `${obstaculo.x}%` }} aria-hidden="true" />)}
      <span className="salto-piso" />
    </button>
    {detenido && estado === 'jugando' && <p role="status">¡Saltá el obstáculo para seguir!</p>}
    {estado === 'terminado' && <p role="status" className="juego-resultado">Hiciste {puntos} puntos</p>}
    {estado !== 'jugando' && <button type="button" onClick={iniciar}>{estado === 'inicio' ? 'JUGAR' : 'JUGAR DE NUEVO'}</button>}
  </section>;
}
