const { Server } = require("socket.io");
const logger = require("../utils/logger");
const Order = require("../models/Order");
const User = require("../models/User");

let io;

const setupSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:3000",
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    logger.info(`User connected: ${socket.id}`);

    // Join user to their room for private notifications
    socket.on("join-user-room", (userId) => {
      socket.join(`user-${userId}`);
      logger.info(`User ${userId} joined their room`);
    });

    // Join admin room for admin notifications
    socket.on("join-admin-room", () => {
      socket.join("admin-room");
      logger.info(`Admin joined admin room: ${socket.id}`);
    });

    // Handle order status updates
    socket.on("order-status-update", async (data) => {
      try {
        const order = await Order.findById(data.orderId).populate("user");
        if (order) {
          // Notify user
          io.to(`user-${order.user._id}`).emit("order-updated", {
            orderId: order.orderId,
            status: order.orderStatus,
            message: `Your order #${order.orderId} status has been updated to ${order.orderStatus}`,
          });
        }
      } catch (error) {
        logger.error("Socket error:", error);
      }
    });

    socket.on("disconnect", () => {
      logger.info(`User disconnected: ${socket.id}`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error("Socket.io not initialized!");
  }
  return io;
};

// Emit order created event to admin room
const emitNewOrder = (order) => {
  const io = getIO();
  io.to("admin-room").emit("new-order", {
    orderId: order.orderId,
    total: order.total,
    customer: order.shippingAddress.name,
    createdAt: order.createdAt,
  });
};

// Emit notification to user
const emitUserNotification = (userId, notification) => {
  const io = getIO();
  io.to(`user-${userId}`).emit("new-notification", notification);
};

// Emit admin notification
const emitAdminNotification = (notification) => {
  const io = getIO();
  io.to("admin-room").emit("admin-notification", notification);
};

module.exports = {
  setupSocket,
  getIO,
  emitNewOrder,
  emitUserNotification,
  emitAdminNotification,
};
