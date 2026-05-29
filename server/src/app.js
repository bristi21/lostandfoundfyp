const express = require("express");
const cors = require("cors");
const path = require("path");

const authRoutes = require("./routes/auth.routes");
const itemRoutes = require("./routes/items.routes");
const adminRoutes = require("./routes/admin.routes");

const app = express();
const publicRoot = path.join(__dirname, "..", "..");

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/admin", adminRoutes);

app.use(express.static(publicRoot));

app.get("/", (_req, res) => {
  res.sendFile(path.join(publicRoot, "index.html"));
});

module.exports = app;
