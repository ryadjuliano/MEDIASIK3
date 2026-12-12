require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// ✅ Tambahkan ini untuk akses file upload via URL
app.use("/uploads/threats", express.static(path.join(__dirname, "uploads/threats")));


// Routes
const authRoutes = require("./src/routes/auth");
app.use("/auth", authRoutes);

const threadsRoutes = require("./src/routes/threats");
app.use("/threat", threadsRoutes);

const attendanceRoutes = require("./src/routes/attendance");
app.use("/attendance", attendanceRoutes);

const apdRoutes = require("./src/routes/apd");
app.use("/apd", apdRoutes);

const sosRoutes = require("./src/routes/sos");
app.use("/sos", sosRoutes);

const incidentRoutes = require("./src/routes/incidents");
app.use("/incidents", incidentRoutes);

const dashboardRoutes = require("./src/routes/dashboard");
app.use("/dashboard", dashboardRoutes);

const briefingRoutes = require("./src/routes/briefings");
app.use("/briefings", briefingRoutes);

const educationRoutes = require("./src/routes/education");
app.use("/education", educationRoutes);

const regulationRoutes = require("./src/routes/regulations");
app.use("/regulations", regulationRoutes);

const quizRoutes = require("./src/routes/quizzes");
app.use("/quizzes", quizRoutes);

const chatRoutes = require("./src/routes/chat");
app.use("/chat", chatRoutes);

const chatTemplateRoutes = require("./src/routes/chatTemplates");
app.use("/chat-templates", chatTemplateRoutes);

const marketplaceRoutes = require("./src/routes/marketplace");
app.use("/marketplace", marketplaceRoutes);

const profileRoutes = require("./src/routes/profile");
app.use("/profile", profileRoutes);

const adminRoutes = require("./src/routes/admin");
app.use("/admin", adminRoutes);

const hseChatRoutes = require("./src/routes/hseChat");
app.use("/hse-chat", hseChatRoutes);

// Vercel imports this file as a serverless function (see vercel.json) and
// calls the exported app directly — it must NOT also call .listen(), which
// would try to bind a port in an environment that doesn't allow it. Local
// dev (`node app.js`) has no VERCEL env var, so it keeps working as a normal
// long-running server.
if (process.env.VERCEL) {
  module.exports = app;
} else {
  const PORT = process.env.PORT || 20000;
  app.listen(PORT, () => {
    console.log(`✅ Server running on port ${PORT}`);
  });
}
