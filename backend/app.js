const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const usersRoutes = require("./routes/usersRoutes.js");
const productRoutes = require("./routes/productRoutes.js");
const contactoRoutes = require("./routes/ContactRoutes.js");
const carritoRoutes = require("./routes/carritoRoutes");
const categoriesRoutes = require("./routes/categories.js");
const comprasRoutes = require("./routes/Compras.js");

const app = express();

const DEFAULT_CORS_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:8080",
  "https://hermanos-jota-flame.vercel.app",
];

function getCorsOrigins() {
  if (!process.env.CORS_ORIGINS) {
    return DEFAULT_CORS_ORIGINS;
  }
  const parsed = process.env.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_CORS_ORIGINS;
}

app.use(
  cors({
    origin: getCorsOrigins(),
  })
);
app.use(express.json());

// Middleware global de logging
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// Rutas
app.use("/api", usersRoutes);
app.use("/api/productos", productRoutes);
app.use("/api/contacto", contactoRoutes);
app.use("/api/carrito", carritoRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/compras", comprasRoutes);

app.use("/images", express.static(path.join(__dirname, "public/images")));

// Healthcheck real (DB)
app.get("/health", (req, res) => {
  const readyState = mongoose.connection.readyState;
  if (readyState === 1) {
    return res.status(200).json({
      status: "ok",
      db: "connected",
      readyState,
    });
  }
  return res.status(503).json({
    status: "degraded",
    db: "disconnected",
    readyState,
  });
});

// 200
app.get("/", (req, res) => {
  res.status(200).send("Bienvenido a la Mueblería Hermanos Jota!");
});

// 404
app.use((req, res) => {
  res.status(404).json({ error: `Ruta: ${req.originalUrl} - no encontrada` });
});

// 500
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Error interno" });
});

module.exports = app;
