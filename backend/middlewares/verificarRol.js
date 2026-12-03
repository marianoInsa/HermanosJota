function verificarRol(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.user || !rolesPermitidos.includes(req.user.rol)) {
      return res.status(403).json({
        error: "Acceso denegado: permisos insuficientes",
      });
    }
    next();
  };
}

module.exports = verificarRol;
