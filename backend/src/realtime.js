const { Server } = require('socket.io');
const { readToken } = require('./auth');

let ioInstance = null;

async function canAccessOrder(pool, user, orderId) {
  const result = await pool.query(
    `SELECT o.id, o.user_id, d.assigned_partner_id, d.delivery_status
     FROM orders o LEFT JOIN deliveries d ON d.order_id=o.id
     WHERE (o.id=$1 OR d.id=$1) AND ($2 IN ('admin','staff') OR o.user_id=$3 OR d.assigned_partner_id=$3)`,
    [orderId, user.role, user.id],
  );
  return result.rows[0] || null;
}

async function canAccessDelivery(pool, user, deliveryId) {
  const result = await pool.query(
    `SELECT d.id,d.order_id,d.delivery_status,o.user_id,d.assigned_partner_id
     FROM deliveries d JOIN orders o ON o.id=d.order_id
     WHERE d.id=$1 AND ($2 IN ('admin','staff') OR o.user_id=$3 OR d.assigned_partner_id=$3)`,
    [deliveryId, user.role, user.id],
  );
  return result.rows[0] || null;
}

function attachRealtime(server, pool) {
  const io = new Server(server, {
    cors: { origin: process.env.CLIENT_ORIGIN?.split(',') || ['http://localhost:5173'] },
  });
  ioInstance = io;

  io.use(async (socket, next) => {
    try {
      const payload = readToken(socket.handshake.auth?.token);
      const userRes = await pool.query('SELECT id, name, email, role, deleted_at FROM users WHERE id=$1', [payload.id]);
      const user = userRes.rows[0];
      if (!user || user.deleted_at !== null) {
        return next(new Error('Account is deactivated'));
      }
      socket.user = { id: user.id, name: user.name, email: user.email, role: user.role };
      next();
    } catch {
      next(new Error('Authentication required'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('join-order', async (orderId, acknowledge = () => {}) => {
      try {
        const access = await canAccessOrder(pool, socket.user, orderId);
        if (!access) return acknowledge({ ok: false, message: 'Order access denied' });
        socket.join(`order:${orderId}`);
        acknowledge({ ok: true });
      } catch {
        acknowledge({ ok: false, message: 'Could not join order conversation' });
      }
    });

    socket.on('join-delivery', async (deliveryId, acknowledge = () => {}) => {
      try {
        const requestedId = Number(deliveryId);
        if (!Number.isInteger(requestedId) || requestedId < 1) return acknowledge({ ok: false, message: 'Invalid delivery id' });
        let access = await canAccessDelivery(pool, socket.user, requestedId);
        if (!access) {
          const orderAccess = await canAccessOrder(pool, socket.user, requestedId);
          if (orderAccess) access = await canAccessDelivery(pool, socket.user, orderAccess.id === requestedId ? orderAccess.id : (await pool.query('SELECT id FROM deliveries WHERE order_id=$1', [requestedId])).rows[0]?.id);
        }
        if (!access) return acknowledge({ ok: false, message: 'Delivery access denied' });
        socket.join(`delivery:${access.id}`);
        acknowledge({ ok: true, deliveryId: access.id, orderId: access.order_id, status: access.delivery_status });
      } catch {
        acknowledge({ ok: false, message: 'Could not join delivery tracking room' });
      }
    });

    socket.on('order-message', async (payload, acknowledge = () => {}) => {
      try {
        const orderId = Number(payload?.orderId);
        const message = String(payload?.message || '').trim();
        if (!orderId || message.length < 1 || message.length > 1000) return acknowledge({ ok: false, message: 'Invalid message' });
        const access = await canAccessOrder(pool, socket.user, orderId);
        if (!access) return acknowledge({ ok: false, message: 'Order access denied' });
        const result = await pool.query(
          `WITH inserted AS (
            INSERT INTO controlled_messages (order_id,sender_id,message) VALUES ($1,$2,$3) RETURNING *
          ) SELECT inserted.id,inserted.message,inserted.created_at,u.name AS sender_name,u.role AS sender_role
            FROM inserted JOIN users u ON u.id=inserted.sender_id`,
          [orderId, socket.user.id, message],
        );
        io.to(`order:${orderId}`).emit('order-message', result.rows[0]);
        acknowledge({ ok: true });
      } catch {
        acknowledge({ ok: false, message: 'Message could not be sent' });
      }
    });
  });

  return io;
}

function broadcastLocationUpdate(deliveryId, payload) {
  if (ioInstance) {
    ioInstance.to(`delivery:${deliveryId}`).emit('delivery:location', { type: 'delivery:location', ...payload });
    ioInstance.to(`delivery:${deliveryId}`).emit('location_update', payload);
  }
}

function broadcastStatusChange(deliveryId, payload) {
  if (ioInstance) {
    ioInstance.to(`delivery:${deliveryId}`).emit('delivery:status', { type: 'delivery:status', ...payload });
    ioInstance.to(`delivery:${deliveryId}`).emit('status_change', payload);
  }
}

function broadcastRouteRerouted(deliveryId, payload) {
  if (ioInstance) {
    ioInstance.to(`delivery:${deliveryId}`).emit('delivery:route', { type: 'delivery:route', ...payload });
    ioInstance.to(`delivery:${deliveryId}`).emit('route_rerouted', payload);
  }
}

module.exports = {
  attachRealtime,
  broadcastLocationUpdate,
  broadcastStatusChange,
  broadcastRouteRerouted,
};
