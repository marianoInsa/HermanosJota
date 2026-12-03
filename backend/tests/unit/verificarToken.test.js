const jwt = require("jsonwebtoken");
const verificarToken = require("../../middlewares/verificarToken");

function createRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe("verificarToken middleware", () => {
  const prevSecret = process.env.JWT_SECRET;

  beforeAll(() => {
    process.env.JWT_SECRET = "unit-test-secret";
  });

  afterAll(() => {
    process.env.JWT_SECRET = prevSecret;
  });

  test("returns 401 when Authorization header is missing", () => {
    const req = { headers: {} };
    const res = createRes();
    const next = jest.fn();

    verificarToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: "Token no proporcionado" });
    expect(next).not.toHaveBeenCalled();
  });

  test("returns 401 when Authorization header has no token part", () => {
    const req = { headers: { authorization: "Bearer" } };
    const res = createRes();
    const next = jest.fn();

    verificarToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test("returns 403 when token is invalid", () => {
    const req = { headers: { authorization: "Bearer invalid.jwt.token" } };
    const res = createRes();
    const next = jest.fn();

    verificarToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: "Token inválido o expirado" });
    expect(next).not.toHaveBeenCalled();
  });

  test("attaches req.user and calls next() for a valid token", () => {
    const token = jwt.sign(
      { id: "u1", email: "user@test.com", rol: "visitante" },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createRes();
    const next = jest.fn();

    verificarToken(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user).toMatchObject({
      id: "u1",
      email: "user@test.com",
      rol: "visitante",
    });
  });
});
