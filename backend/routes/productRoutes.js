const express = require("express");
const router = express.Router();
const verificarToken = require("../middlewares/verificarToken");
const verificarRol = require("../middlewares/verificarRol");

const {
  getAllProductos,
  getProductoPorId,
  postProducto,
  updateProducto,
  deleteProducto,
} = require("../controllers/ProductosController");

// GET todos los productos
router.get("/", getAllProductos);

// GET producto por id personalizado
router.get("/:id", getProductoPorId);

// POST crear nuevo producto
router.post("/", verificarToken, verificarRol("administrador", "editor"), postProducto);

// PUT actualizar producto por id personalizado
router.put("/:id", verificarToken, verificarRol("administrador", "editor"), updateProducto);

// DELETE eliminar producto por id personalizado
router.delete("/:id", verificarToken, verificarRol("administrador", "editor"), deleteProducto);

module.exports = router;
