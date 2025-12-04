import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import axios from 'axios';

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use(express.json());

interface Question {
  id: string;
  title: string;
  description: string;
  testCases: { input: string; output: string }[];
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
}

const questions: Question[] = [
  {
    id: '1',
    title: 'Two Sum',
    description: 'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.',
    testCases: [
      { input: '[2,7,11,15], 9', output: '[0,1]' },
      { input: '[3,2,4], 6', output: '[1,2]' },
      { input: '[3,3], 6', output: '[0,1]' },
    ],
    difficulty: 'EASY',
  },
];

interface Room {
  players: string[];
  question: Question;
}

const rooms: { [roomId: string]: Room } = {};

function generateRoomId(): string {
  return Math.random().toString(36).substring(2, 9);
}

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  socket.on('join-battle', async () => {
    let roomId: string | null = null;
    for (const [id, room] of Object.entries(rooms)) {
      if (room.players.length === 1) {
        roomId = id;
        room.players.push(socket.id);
        break;
      }
    }

    if (!roomId) {
      roomId = generateRoomId();
      try {
        const response = await axios.get('http://localhost:3000/api/questions/');
        rooms[roomId] = {
          players: [socket.id],
          question: response.data,
        };
      } catch (error) {
        socket.emit('error', { message: 'Failed to fetch question' });
        return;
      }
    }

    socket.join(roomId);
    const room = rooms[roomId];
    socket.emit('matched', {
      roomId,
      opponentId: room.players.find((id) => id !== socket.id) || null,
      question: room.question,
    });

    if (room.players.length === 2) {
      io.to(roomId).emit('matched', {
        roomId,
        opponentId: socket.id,
        question: room.question,
      });
    }
  });

  socket.on('send-message', ({ roomId, message }) => {
    io.to(roomId).emit('receive-message', { message, senderId: socket.id });
  });

  socket.on('submit-solution', ({ roomId }) => {
    const room = rooms[roomId];
    if (room) {
      io.to(roomId).emit('battle-won', { winnerId: socket.id });
      delete rooms[roomId];
    }
  });

  socket.on('leave-battle', ({ roomId }) => {
    const room = rooms[roomId];
    if (room) {
      room.players = room.players.filter((id) => id !== socket.id);
      socket.leave(roomId);
      if (room.players.length === 0) {
        delete rooms[roomId];
      } else {
        io.to(roomId).emit('opponent-disconnected');
      }
    }
  });

  socket.on('disconnect', () => {
    for (const [roomId, room] of Object.entries(rooms)) {
      if (room.players.includes(socket.id)) {
        room.players = room.players.filter((id) => id !== socket.id);
        if (room.players.length === 0) {
          delete rooms[roomId];
        } else {
          io.to(roomId).emit('opponent-disconnected');
        }
        break;
      }
    }
    console.log(`User disconnected: ${socket.id}`);
  });
});

app.get('/api/questions/', (req, res) => {
  const randomIndex = Math.floor(Math.random() * questions.length);
  res.json(questions[randomIndex]);
});

server.listen(4000, () => {
  console.log('Server running on http://localhost:4000');
});