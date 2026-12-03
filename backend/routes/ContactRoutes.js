const express = require("express");
const router = express.Router();
const verifyCaptcha = require("../middlewares/recaptchaMiddleware");
const verificarToken = require("../middlewares/verificarToken");
const verificarRol = require("../middlewares/verificarRol");
const {
  postFormulario,
  getAllFormularios,
  getFormularioPorId,
} = require("../controllers/ContactController");

router.post("/", verifyCaptcha, postFormulario);

router.get("/", verificarToken, verificarRol("administrador"), getAllFormularios);

router.get("/:id", verificarToken, verificarRol("administrador"), getFormularioPorId);

module.exports = router;
