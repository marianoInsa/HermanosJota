jest.mock("../../controllers/CaptchaController", () => ({
  verifyRecaptcha: jest.fn(),
}));

const request = require("supertest");
const app = require("../../app");
const { verifyRecaptcha } = require("../../controllers/CaptchaController");
const Categoria = require("../../models/categories");
const Producto = require("../../models/producto");
const {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
  createUserAndToken,
} = require("./setupDb");

describe("Compras & Contacto Integration", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  test("Compras: sequential nroCompra autoincrement, estado forced pendiente, and admin RBAC", async () => {
    const { token: buyerToken } = await createUserAndToken({
      email: "buyer@test.com",
      rol: "visitante",
    });
    const { token: adminToken } = await createUserAndToken({
      email: "admin@test.com",
      rol: "administrador",
    });

    const cat = await Categoria.create({ nombre: "Living", activa: true });
    const prod = await Producto.create({
      id: "sofa-patagonia",
      titulo: "Sofá Patagonia",
      Precio: 150000,
      categoria: cat._id.toString(),
      stock: 5,
      imagen: "/images/Catalogo/Sofá-Patagonia.png",
    });

    const payload = {
      nombreCompleto: "Comprador Uno",
      dni: "30111222",
      email: "buyer@test.com",
      telefono: "1155550000",
      direccionCalle: "Av. San Juan 2847",
      direccionLocalidad: "CABA",
      direccionProvincia: "Buenos Aires",
      direccionPais: "Argentina",
      estado: "entregado",
      pago: { metodo: "transferencia" },
      productos: [
        {
          productoId: prod._id,
          nombre: prod.titulo,
          precio: prod.Precio,
          cantidad: 1,
          imagen: prod.imagen,
        },
      ],
      subtotal: 150000,
      costoEnvio: 0,
      total: 150000,
    };

    const compra1 = await request(app)
      .post("/api/compras")
      .set("Authorization", `Bearer ${buyerToken}`)
      .send(payload);
    expect(compra1.status).toBe(201);
    expect(compra1.body.nroCompra).toBe(1);
    expect(compra1.body.compra.estado).toBe("pendiente");

    const compra2 = await request(app)
      .post("/api/compras")
      .set("Authorization", `Bearer ${buyerToken}`)
      .send(payload);
    expect(compra2.status).toBe(201);
    expect(compra2.body.nroCompra).toBe(2);

    const misCompras = await request(app)
      .get("/api/compras/mis-compras")
      .set("Authorization", `Bearer ${buyerToken}`);
    expect(misCompras.status).toBe(200);
    expect(misCompras.body.count).toBe(2);

    const forbiddenAdmin = await request(app)
      .get("/api/compras/admin/todas")
      .set("Authorization", `Bearer ${buyerToken}`);
    expect(forbiddenAdmin.status).toBe(403);

    const adminList = await request(app)
      .get("/api/compras/admin/todas")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.count).toBe(2);

    const updateState = await request(app)
      .put(`/api/compras/${compra1.body.compra._id}/estado`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ estado: "confirmado" });
    expect(updateState.status).toBe(200);
    expect(updateState.body.compra.estado).toBe("confirmado");
  });

  test("Contacto: POST validates mocked captcha and GET requires administrador", async () => {
    const { token: visitorToken } = await createUserAndToken({
      email: "vis@test.com",
      rol: "visitante",
    });
    const { token: adminToken } = await createUserAndToken({
      email: "admin@test.com",
      rol: "administrador",
    });

    verifyRecaptcha.mockResolvedValueOnce({ success: false });
    const badCaptcha = await request(app).post("/api/contacto").send({
      nombre: "Juan",
      email: "juan@test.com",
      mensaje: "Consulta de prueba valida",
      captchaToken: "bad",
    });
    expect(badCaptcha.status).toBe(403);

    verifyRecaptcha.mockResolvedValueOnce({ success: true });
    const okCaptcha = await request(app).post("/api/contacto").send({
      nombre: "Juan",
      email: "juan@test.com",
      mensaje: "Consulta de prueba valida",
      captchaToken: "good",
    });
    expect(okCaptcha.status).toBe(201);

    const noAuthGet = await request(app).get("/api/contacto");
    expect(noAuthGet.status).toBe(401);

    const visitorGet = await request(app)
      .get("/api/contacto")
      .set("Authorization", `Bearer ${visitorToken}`);
    expect(visitorGet.status).toBe(403);

    const adminGet = await request(app)
      .get("/api/contacto")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminGet.status).toBe(200);
    expect(adminGet.body.cantidad).toBeGreaterThanOrEqual(1);
  });
});
