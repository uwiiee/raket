require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const http = require("http");
const { Server } = require("socket.io");

const { createApp } = require("./src/app");
const { connectDB } = require("./src/config/db");
const { registerChatSocket } = require("./src/sockets/chat.socket");

async function main() {
  await connectDB();

  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: "*" } });

  registerChatSocket(io);

  const PORT = process.env.PORT || 5000;
  server.listen(PORT, "0.0.0.0", () => console.log(`Server running on port ${PORT}`));
}

main().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
