import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { tokenService } from '../services/TokenService';
import { env } from '../config/env';
import { logger } from '../utils/logger';

let _io: SocketIOServer | null = null;

export function initializeSocketServer(httpServer: HttpServer): SocketIOServer {
  _io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGINS,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // ── Auth middleware: require valid JWT for socket connections ─────────────
  _io.use((socket: Socket, next) => {
    const token =
      socket.handshake.auth.token as string | undefined ??
      (socket.handshake.headers.authorization?.replace('Bearer ', '') as string | undefined);

    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const payload = tokenService.verifyAccessToken(token);
      socket.data.userId = payload.sub;
      socket.data.tenantId = payload.tenantId;
      socket.data.role = payload.role;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  _io.on('connection', (socket: Socket) => {
    const userId = socket.data.userId as string;
    const tenantId = socket.data.tenantId as string;

    // Join user-specific room for targeted events (multi-tenant isolation)
    void socket.join(`user:${userId}`);
    void socket.join(`tenant:${tenantId}`);

    logger.info('Socket client connected', {
      socketId: socket.id,
      userId,
      tenantId,
    });

    socket.on('disconnect', (reason) => {
      logger.info('Socket client disconnected', {
        socketId: socket.id,
        userId,
        reason,
      });
    });

    socket.on('error', (err: Error) => {
      logger.error('Socket error', { socketId: socket.id, error: err.message });
    });
  });

  logger.info('Socket.io server initialized');
  return _io;
}

export function getSocketServer(): SocketIOServer | null {
  return _io;
}
