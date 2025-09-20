require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/database");
const logger = require("./utils/logger");
const { setupSocket } = require("./config/socket");

// Connect to database
connectDB();

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  logger.info(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
});

// Setup Socket.io
setupSocket(server);

// Handle unhandled promise rejections
process.on("unhandledRejection", (err, promise) => {
  logger.error(`Error: ${err.message}`);
  // Close server & exit process
  server.close(() => {
    process.exit(1);
  });
});

// Handle uncaught exceptions
process.on("uncaughtException", (err) => {
  logger.error(`Error: ${err.message}`);
  process.exit(1);
});
