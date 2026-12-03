const verificarRol = require("../../middlewares/verificarRol");

function createRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe("verificarRol middleware", () => {
  test("returns 403 when req.user is missing", () => {
    const middleware = verificarRol("administrador");
    const req = {};
    const res = createRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      error: "Acceso denegado: permisos insuficientes",
    });
    expect(next).not.toHaveBeenCalled();
  });

  test("returns 403 when user role is not allowed", () => {
    const middleware = verificarRol("administrador", "editor");
    const req = { user: { id: "u1", rol: "visitante" } };
    const res = createRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  test("calls next() when user role is allowed", () => {
    const middleware = verificarRol("administrador", "editor");
    const req = { user: { id: "u2", rol: "editor" } };
    const res = createRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });
});
