jest.mock("../../controllers/CaptchaController", () => ({
  verifyRecaptcha: jest.fn(),
}));

const { verifyRecaptcha } = require("../../controllers/CaptchaController");
const verifyCaptchaMiddleware = require("../../middlewares/recaptchaMiddleware");

function createRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe("recaptchaMiddleware", () => {
  test("returns 400 when captchaToken is missing", async () => {
    const req = { body: {}, ip: "127.0.0.1" };
    const res = createRes();
    const next = jest.fn();

    await verifyCaptchaMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: "Token de reCaptcha es requerido",
    });
    expect(verifyRecaptcha).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  test("returns 403 when verifyRecaptcha returns success: false", async () => {
    verifyRecaptcha.mockResolvedValueOnce({
      success: false,
      "error-codes": ["invalid-input-response"],
    });
    const req = { body: { captchaToken: "bad-token" }, ip: "127.0.0.1" };
    const res = createRes();
    const next = jest.fn();

    await verifyCaptchaMiddleware(req, res, next);

    expect(verifyRecaptcha).toHaveBeenCalledWith("bad-token", "127.0.0.1");
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: "Captcha inválido" });
    expect(next).not.toHaveBeenCalled();
  });

  test("calls next() when verifyRecaptcha returns success: true", async () => {
    verifyRecaptcha.mockResolvedValueOnce({ success: true });
    const req = { body: { captchaToken: "good-token" }, ip: "127.0.0.1" };
    const res = createRes();
    const next = jest.fn();

    await verifyCaptchaMiddleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  test("returns 500 when verifyRecaptcha throws", async () => {
    verifyRecaptcha.mockRejectedValueOnce(new Error("network error"));
    const req = { body: { captchaToken: "tok" }, ip: "127.0.0.1" };
    const res = createRes();
    const next = jest.fn();

    await verifyCaptchaMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Error verificando captcha" });
    expect(next).not.toHaveBeenCalled();
  });
});
