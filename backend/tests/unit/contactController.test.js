const {
  postFormulario,
  getAllFormularios,
  getFormularioPorId,
} = require("../../controllers/ContactController");

function createRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe("ContactController", () => {
  test("returns 400 with field details when required fields are missing", async () => {
    const req = { body: { nombre: "", email: "", mensaje: "" } };
    const res = createRes();

    await postFormulario(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: "Todos los campos son obligatorios",
        detalles: {
          nombre: "Nombre es requerido",
          email: "Email es requerido",
          mensaje: "Mensaje es requerido",
        },
      })
    );
  });

  test("returns 400 when nombre is shorter than 2 characters", async () => {
    const req = {
      body: {
        nombre: "A",
        email: "ana@example.com",
        mensaje: "Consulta sobre silla",
      },
    };
    const res = createRes();

    await postFormulario(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: "El nombre debe tener al menos 2 caracteres",
    });
  });

  test("returns 400 when email format is invalid", async () => {
    const req = {
      body: {
        nombre: "Ana",
        email: "correo-invalido",
        mensaje: "Consulta sobre silla",
      },
    };
    const res = createRes();

    await postFormulario(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Email inválido" });
  });

  test("returns 400 when mensaje is shorter than 10 characters", async () => {
    const req = {
      body: {
        nombre: "Ana",
        email: "ana@example.com",
        mensaje: "Hola",
      },
    };
    const res = createRes();

    await postFormulario(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: "El mensaje debe tener al menos 10 caracteres",
    });
  });

  test("returns 201 and stores normalized message, then retrieves by list and id", async () => {
    const req = {
      body: {
        nombre: "  Ana Pérez  ",
        email: "  ANA@Example.com  ",
        mensaje: "  Quiero consultar por stock del sofá Patagonia.  ",
      },
    };
    const res = createRes();

    await postFormulario(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    const payload = res.json.mock.calls[0][0];
    expect(payload.success).toBe(true);
    expect(payload.data).toMatchObject({
      nombre: "Ana Pérez",
      email: "ana@example.com",
      mensaje: "Quiero consultar por stock del sofá Patagonia.",
    });

    const listRes = createRes();
    getAllFormularios({}, listRes);
    expect(listRes.status).toHaveBeenCalledWith(200);
    expect(listRes.json.mock.calls[0][0].cantidad).toBeGreaterThanOrEqual(1);

    const byIdRes = createRes();
    getFormularioPorId({ params: { id: payload.data.id } }, byIdRes);
    expect(byIdRes.status).toHaveBeenCalledWith(200);
    expect(byIdRes.json.mock.calls[0][0].formulario.id).toBe(payload.data.id);

    const notFoundRes = createRes();
    getFormularioPorId({ params: { id: "non-existent-id" } }, notFoundRes);
    expect(notFoundRes.status).toHaveBeenCalledWith(404);
  });
});
