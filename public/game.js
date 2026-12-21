const socket = io();
let codigo = null;
let miColor = null;
let turno = 'blanco';
let seleccion = null;
let tablero = [];
let tableroHTML = [];
let movimientosPosibles = [];
let debeCapturar = false;
let partidaTerminada = false;

// ----------------- MENÚ -----------------
function crearSala() { socket.emit('crearSala'); }
function unirse() {
  const c = document.getElementById('inputCodigo').value.toUpperCase().trim();
  if (!c) return;
  socket.emit('unirSala', { codigo: c });
}
function mostrarMensaje(t) { document.getElementById('mensaje').textContent = t; }

// ----------------- SOCKET -----------------
socket.on('salaCreada', (data) => {
  codigo = data.codigo;
  miColor = data.color;
  iniciarJuego();
  document.getElementById('estado').textContent =
    `Hola 👋 Comparte el código ${codigo} (o el enlace) con Yanara`;
});

socket.on('salaUnida', (data) => {
  codigo = data.codigo;
  miColor = data.color;
  iniciarJuego();
});

socket.on('oponenteListo', () => {
  document.getElementById('estado').textContent =
    `🔥 ¡Hola Yanara! ¿Lista para perder la paciencia? Empieza blanco.`;
});

socket.on('oponenteDesconectado', () => {
  document.getElementById('estado').textContent = '⚠️ Yanara se desconectó.';
});

socket.on('errorSala', (msg) => mostrarMensaje(msg));

socket.on('movimiento', (mov) => {
  aplicarMovimiento(mov);
  turno = turno === 'blanco' ? 'negro' : 'blanco';
  seleccion = null;
  movimientosPosibles = [];
  actualizarEstadoTurno();
  dibujar();
});

socket.on('mensajeChat', (msg) => {
  const cont = document.getElementById('mensajes');
  const p = document.createElement('p');
  p.className = msg.autor === miColor ? 'propio' : 'ajeno';
  p.innerHTML = `<b>${msg.autor === miColor ? 'Tú' : 'Yanara'} (${msg.hora}):</b> ${msg.texto}`;
  cont.appendChild(p);
  cont.scrollTop = cont.scrollHeight;
});

socket.on('reiniciar', () => {
  inicializarTablero();
  turno = 'blanco';
  seleccion = null;
  movimientosPosibles = [];
  debeCapturar = false;
  partidaTerminada = false;
  dibujar();
  actualizarEstadoTurno();
  document.getElementById('estado').textContent = 'Juego reiniciado ♻️';
});

// ----------------- INICIO -----------------
function iniciarJuego() {
  document.getElementById('menu').style.display = 'none';
  document.getElementById('juego').style.display = 'block';
  document.getElementById('codigoSala').textContent = codigo;
  document.getElementById('miColor').textContent = miColor;
  inicializarTablero();
  crearTableroHTML();
  turno = 'blanco';
  actualizarEstadoTurno();
  dibujar();
}

function copiarEnlace() {
  const url = `${location.origin}?sala=${codigo}`;
  navigator.clipboard.writeText(url);
  document.getElementById('estado').textContent = '🔗 Enlace copiado: ' + url;
}

function reiniciar() {
  socket.emit('reiniciar', { codigo });
  inicializarTablero();
  turno = 'blanco';
  seleccion = null;
  movimientosPosibles = [];
  debeCapturar = false;
  partidaTerminada = false;
  dibujar();
  actualizarEstadoTurno();
}

// ----------------- CHAT -----------------
function enviarChat() {
  const input = document.getElementById('textoChat');
  const texto = input.value.trim();
  if (!texto) return;
  socket.emit('mensajeChat', { codigo, texto, autor: miColor });
  input.value = '';
  input.focus();
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && document.activeElement.id === 'textoChat') enviarChat();
});

// ----------------- TABLERO -----------------
function inicializarTablero() {
  tablero = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let f = 0; f < 3; f++)
    for (let c = 0; c < 8; c++)
      if ((f + c) % 2 === 1) tablero[f][c] = 'n';
  for (let f = 5; f < 8; f++)
    for (let c = 0; c < 8; c++)
      if ((f + c) % 2 === 1) tablero[f][c] = 'b';
}

function crearTableroHTML() {
  const cont = document.getElementById('tablero');
  cont.innerHTML = '';
  tableroHTML = [];
  for (let f = 0; f < 8; f++) {
    tableroHTML[f] = [];
    for (let c = 0; c < 8; c++) {
      const div = document.createElement('div');
      // Coordenadas visuales (para el color de la casilla)
      const vf = miColor === 'negro' ? 7 - f : f;
      const vc = miColor === 'negro' ? 7 - c : c;
      div.className = 'casilla ' + ((vf + vc) % 2 === 0 ? 'clara' : 'oscura');
      // IMPORTANTE: el clic usa las coordenadas REALES (f, c), no las visuales
      div.onclick = () => clickCasilla(f, c);
      cont.appendChild(div);
      tableroHTML[f][c] = div;
    }
  }
}

function dibujar() {
  for (let f = 0; f < 8; f++) {
    for (let c = 0; c < 8; c++) {
      const div = tableroHTML[f][c];
      if (!div) continue;
      const pieza = tablero[f][c];
      let simbolo = '';
      if (pieza === 'b') simbolo = '⚪';
      else if (pieza === 'n') simbolo = '⚫';
      else if (pieza === 'bD') simbolo = '👑';
      else if (pieza === 'nD') simbolo = '♛';
      div.textContent = simbolo;
      div.classList.remove('seleccionada', 'posible', 'capturaPosible');
    }
  }
  if (seleccion) {
    tableroHTML[seleccion.f][seleccion.c].classList.add('seleccionada');
    movimientosPosibles.forEach(m => {
      tableroHTML[m.f][m.c].classList.add(m.captura ? 'capturaPosible' : 'posible');
    });
  }
}

function actualizarEstadoTurno() {
  document.getElementById('turno').textContent = turno;
  if (turno === miColor) {
    document.getElementById('estado').textContent =
      debeCapturar ? '⚠️ Captura obligatoria disponible' : '🎯 Tu turno';
  } else {
    document.getElementById('estado').textContent = '⏳ Turno de Yanara...';
  }
}

// ----------------- CLICK -----------------
function clickCasilla(f, c) {
  if (partidaTerminada || turno !== miColor) return;
  const pieza = tablero[f][c];

  if (seleccion) {
    const mov = movimientosPosibles.find(m => m.f === f && m.c === c);
    if (mov) {
      ejecutarMovimiento(seleccion, { f, c }, mov);
      return;
    }
    if (pieza && pieza[0] === miColor[0]) {
      seleccionarPieza(f, c);
      return;
    }
    seleccion = null;
    movimientosPosibles = [];
    debeCapturar = false;
    dibujar();
    return;
  }
  if (pieza && pieza[0] === miColor[0]) seleccionarPieza(f, c);
}

function seleccionarPieza(f, c) {
  seleccion = { f, c };
  const color = miColor[0];
  const capturasGlobales = obtenerCapturasObligatorias(color);
  if (capturasGlobales.length > 0) {
    debeCapturar = true;
    movimientosPosibles = capturasGlobales.filter(m => m.desde.f === f && m.desde.c === c);
    if (movimientosPosibles.length === 0) {
      seleccion = null;
      document.getElementById('estado').textContent = '⚠️ Debes capturar con otra pieza';
    }
  } else {
    debeCapturar = false;
    movimientosPosibles = movimientosSimples(f, c, color);
  }
  dibujar();
}

function ejecutarMovimiento(desde, hasta, mov) {
  const movimiento = {
    desde,
    hasta,
    captura: mov.captura || null,
    esCapturaMultiple: mov.captura ? true : false
  };
  aplicarMovimiento(movimiento);
  socket.emit('movimiento', { codigo, movimiento });

  seleccion = null;
  movimientosPosibles = [];
  debeCapturar = false;

  if (movimiento.captura) {
    const color = miColor[0];
    const pieza = tablero[hasta.f][hasta.c];
    const masCapturas = obtenerCapturasDePieza(hasta.f, hasta.c, pieza);
    if (masCapturas.length > 0) {
      seleccion = hasta;
      movimientosPosibles = masCapturas;
      debeCapturar = true;
      document.getElementById('estado').textContent = '⚠️ ¡Sigue capturando!';
      dibujar();
      return;
    }
  }

  turno = turno === 'blanco' ? 'negro' : 'blanco';
  actualizarEstadoTurno();
  dibujar();
  verificarFinPartida();
}

// ----------------- APLICAR MOVIMIENTO -----------------
function aplicarMovimiento(mov) {
  const { desde, hasta, captura } = mov;
  const pieza = tablero[desde.f][desde.c];
  tablero[hasta.f][hasta.c] = pieza;
  tablero[desde.f][desde.c] = null;
  if (captura) tablero[captura.f][captura.c] = null;

  if (pieza === 'b' && hasta.f === 0) tablero[hasta.f][hasta.c] = 'bD';
  if (pieza === 'n' && hasta.f === 7) tablero[hasta.f][hasta.c] = 'nD';

  dibujar();
}

// ----------------- REGLAS DAMAS -----------------
function dentro(f, c) { return f >= 0 && f < 8 && c >= 0 && c < 8; }

function movimientosSimples(f, c, color) {
  const pieza = tablero[f][c];
  if (!pieza) return [];
  const esDama = pieza.includes('D');
  const dirs = esDama
    ? [[-1,-1],[-1,1],[1,-1],[1,1]]
    : (color === 'b' ? [[-1,-1],[-1,1]] : [[1,-1],[1,1]]);
  const res = [];

  for (const [df, dc] of dirs) {
    if (esDama) {
      let sf = f + df, sc = c + dc;
      while (dentro(sf, sc) && !tablero[sf][sc]) {
        res.push({ f: sf, c: sc });
        sf += df; sc += dc;
      }
    } else {
      const nf = f + df, nc = c + dc;
      if (dentro(nf, nc) && !tablero[nf][nc]) res.push({ f: nf, c: nc });
    }
  }
  return res;
}

function obtenerCapturasDePieza(f, c, pieza) {
  const color = pieza[0];
  const esDama = pieza.includes('D');
  const dirs = [[-1,-1],[-1,1],[1,-1],[1,1]];
  const res = [];

  for (const [df, dc] of dirs) {
    let sf = f + df, sc = c + dc;
    while (dentro(sf, sc) && !tablero[sf][sc]) {
      if (!esDama) break;
      sf += df; sc += dc;
    }
    if (!dentro(sf, sc)) continue;
    const enemigo = tablero[sf][sc];
    if (!enemigo || enemigo[0] === color) continue;
    let nf = sf + df, nc = sc + dc;
    while (dentro(nf, nc) && !tablero[nf][nc]) {
      res.push({ f: nf, c: nc, captura: { f: sf, c: sc } });
      if (!esDama) break;
      nf += df; nc += dc;
    }
  }
  return res;
}

function obtenerCapturasObligatorias(color) {
  const res = [];
  for (let f = 0; f < 8; f++) {
    for (let c = 0; c < 8; c++) {
      const p = tablero[f][c];
      if (p && p[0] === color) {
        const caps = obtenerCapturasDePieza(f, c, p);
        caps.forEach(cap => res.push({ ...cap, desde: { f, c } }));
      }
    }
  }
  return res;
}

// ----------------- FIN DE PARTIDA -----------------
function verificarFinPartida() {
  let hayBlancas = false, hayNegras = false;
  for (let f = 0; f < 8; f++)
    for (let c = 0; c < 8; c++) {
      if (tablero[f][c] === 'b' || tablero[f][c] === 'bD') hayBlancas = true;
      if (tablero[f][c] === 'n' || tablero[f][c] === 'nD') hayNegras = true;
    }

  if (!hayBlancas) {
    partidaTerminada = true;
    document.getElementById('estado').textContent = '🏆 ¡Ganan las negras (Yanara)!';
  } else if (!hayNegras) {
    partidaTerminada = true;
    document.getElementById('estado').textContent = '🏆 ¡Ganan las blancas (Tú)!';
  } else {
    const siguiente = turno === 'blanco' ? 'b' : 'n';
    const caps = obtenerCapturasObligatorias(siguiente);
    if (caps.length > 0) return;
    let hayMov = false;
    for (let f = 0; f < 8 && !hayMov; f++)
      for (let c = 0; c < 8 && !hayMov; c++) {
        const p = tablero[f][c];
        if (p && p[0] === siguiente) {
          if (movimientosSimples(f, c, siguiente).length > 0) hayMov = true;
        }
      }
    if (!hayMov) {
      partidaTerminada = true;
      const ganador = turno === 'blanco' ? 'Negras (Yanara)' : 'Blancas (Tú)';
      document.getElementById('estado').textContent = `🏆 ¡Gana ${ganador}! Sin movimientos`;
    }
  }
}

// ----------------- AUTO-UNIRSE POR URL -----------------
window.addEventListener('load', () => {
  const params = new URLSearchParams(location.search);
  const sala = params.get('sala');
  if (sala) {
    document.getElementById('inputCodigo').value = sala.toUpperCase();
    if (socket.connected) setTimeout(unirse, 300);
    else socket.on('connect', () => setTimeout(unirse, 300));
  }
});
