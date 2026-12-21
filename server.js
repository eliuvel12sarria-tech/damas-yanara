const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// Salas: { codigo: { jugadores: [id1, id2], chat: [] } }
const salas = {};

function generarCodigo() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

io.on('connection', (socket) => {
  socket.on('crearSala', () => {
    const codigo = generarCodigo();
    salas[codigo] = { jugadores: [socket.id], chat: [] };
    socket.join(codigo);
    socket.emit('salaCreada', { codigo, color: 'blanco' });
    console.log(`Sala ${codigo} creada`);
  });

  socket.on('unirSala', ({ codigo }) => {
    const sala = salas[codigo];
    if (!sala) return socket.emit('errorSala', 'La sala no existe');
    if (sala.jugadores.length >= 2) return socket.emit('errorSala', 'La sala está llena');

    sala.jugadores.push(socket.id);
    socket.join(codigo);
    socket.emit('salaUnida', { codigo, color: 'negro' });

    // Enviar historial de chat al que entra
    sala.chat.forEach(msg => socket.emit('mensajeChat', msg));

    io.to(sala.jugadores[0]).emit('oponenteListo');
    console.log(`Jugador unido a ${codigo}`);
  });

  socket.on('movimiento', ({ codigo, movimiento }) => {
    socket.to(codigo).emit('movimiento', movimiento);
  });

  socket.on('mensajeChat', ({ codigo, texto, autor }) => {
    const sala = salas[codigo];
    if (!sala) return;
    const msg = { texto, autor, hora: new Date().toLocaleTimeString('es', {hour:'2-digit', minute:'2-digit'}) };
    sala.chat.push(msg);
    io.to(codigo).emit('mensajeChat', msg);
  });

  socket.on('reiniciar', ({ codigo }) => {
    socket.to(codigo).emit('reiniciar');
  });

  socket.on('disconnect', () => {
    for (const codigo in salas) {
      const sala = salas[codigo];
      const idx = sala.jugadores.indexOf(socket.id);
      if (idx !== -1) {
        sala.jugadores.splice(idx, 1);
        socket.to(codigo).emit('oponenteDesconectado');
        if (sala.jugadores.length === 0) delete salas[codigo];
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => console.log(`Servidor en puerto ${PORT}`));
