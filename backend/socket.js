import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import env from './config/env.js';

const userSockets = new Map();

export function createSocketServer(httpServer) {
    const io = new Server(httpServer, {
        cors: {
            origin: env.corsOrigin,
            methods: ['GET', 'POST'],
            credentials: true
        }
    });

    io.use(async (socket, next) => {
        const token = socket.handshake.auth.token || socket.handshake.query.token;
        if (!token) {
            return next(new Error('Authentication required'));
        }

        try {
            const decoded = jwt.verify(token, env.jwtSecret);
            socket.user = decoded;
            next();
        } catch (err) {
            next(new Error('Invalid token'));
        }
    });

    io.on('connection', (socket) => {
        const userId = socket.user.id;

        if (!userSockets.has(userId)) {
            userSockets.set(userId, new Set());
        }
        userSockets.get(userId).add(socket.id);

        socket.join(`user:${userId}`);
        socket.join(`role:${socket.user.role}`);

        socket.on('disconnect', () => {
            const sockets = userSockets.get(userId);
            if (sockets) {
                sockets.delete(socket.id);
                if (sockets.size === 0) {
                    userSockets.delete(userId);
                }
            }
        });
    });

    return io;
}

export function emitToUser(io, userId, event, data) {
    io.to(`user:${userId}`).emit(event, data);
}

export function emitToRole(io, role, event, data) {
    io.to(`role:${role}`).emit(event, data);
}

export function emitToAll(io, event, data) {
    io.emit(event, data);
}

export function getConnectedUsers() {
    return Array.from(userSockets.keys());
}

export function isUserOnline(userId) {
    return userSockets.has(userId);
}