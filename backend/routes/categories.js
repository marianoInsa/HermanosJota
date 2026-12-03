const express = require("express");
const router = express.Router();
const verificarToken = require("../middlewares/verificarToken");
const verificarRol = require("../middlewares/verificarRol");

const {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory
} = require("../controllers/categoriesController"); // <-- plural

router.get("/", getAllCategories);
router.get("/:id", getCategoryById);
router.post("/", verificarToken, verificarRol("administrador", "editor"), createCategory);
router.put("/:id", verificarToken, verificarRol("administrador", "editor"), updateCategory);
router.delete("/:id", verificarToken, verificarRol("administrador", "editor"), deleteCategory);

module.exports = router;
