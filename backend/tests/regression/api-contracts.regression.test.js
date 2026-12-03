const request = require("supertest");
const app = require("../../app");
const { seed } = require("../../scripts/seed");
const {
  getTestMongoUri,
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
  createUserAndToken,
} = require("../integration/setupDb");

describe("@regression API Contracts", () => {
  const prevMongoUri = process.env.MONGO_URI;
  const prevAdminEmail = process.env.ADMIN_EMAIL;
  const prevAdminPassword = process.env.ADMIN_PASSWORD;

  beforeAll(async () => {
    process.env.MONGO_URI = getTestMongoUri();
    process.env.ADMIN_EMAIL = "regression-admin@hermanosjota.local";
    process.env.ADMIN_PASSWORD = "RegressionPassword123!";

    await connectTestDb();
    await clearTestDb();
    await disconnectTestDb();

    await seed();
    await connectTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
    process.env.MONGO_URI = prevMongoUri;
    process.env.ADMIN_EMAIL = prevAdminEmail;
    process.env.ADMIN_PASSWORD = prevAdminPassword;
  });

  test("@regression seeded products preserve Precio, slug id, and /images/Catalogo/ contract", async () => {
    const res = await request(app).get("/api/productos");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(12);

    for (const prod of res.body) {
      expect(typeof prod.id).toBe("string");
      expect(prod.id.length).toBeGreaterThan(0);
      expect(typeof prod.titulo).toBe("string");
      expect(typeof prod.Precio).toBe("number");
      expect(prod.Precio).toBeGreaterThan(0);
      expect(prod.imagen).toMatch(/^\/images\/Catalogo\//);
      expect(prod.imagenHover).toMatch(/^\/images\//);
    }
  });

  test("@regression 3 sequential purchases generate strictly unique sequential nroCompra", async () => {
    const prodRes = await request(app).get("/api/productos");
    const prod = prodRes.body[0];
    const { token } = await createUserAndToken({
      email: "reg-buyer@test.com",
      rol: "visitante",
    });

    const nros = [];
    for (let i = 0; i < 3; i++) {
      const compraRes = await request(app)
        .post("/api/compras")
        .set("Authorization", `Bearer ${token}`)
        .send({
          nombreCompleto: "Regresión Comprador",
          dni: "30123456",
          email: "reg-buyer@test.com",
          telefono: "1144445555",
          direccionCalle: "Av. San Juan 2847",
          direccionLocalidad: "CABA",
          direccionProvincia: "Buenos Aires",
          direccionPais: "Argentina",
          pago: { metodo: "efectivo" },
          productos: [
            {
              productoId: prod._id,
              nombre: prod.titulo,
              precio: prod.Precio,
              cantidad: 1,
              imagen: prod.imagen,
            },
          ],
          subtotal: prod.Precio,
          costoEnvio: 0,
          total: prod.Precio,
        });
      expect(compraRes.status).toBe(201);
      nros.push(compraRes.body.nroCompra);
    }

    expect(nros).toEqual([1, 2, 3]);
    expect(new Set(nros).size).toBe(3);
  });

  test("@regression security guards block unauthenticated writes and privilege escalation", async () => {
    const prodWrite = await request(app)
      .post("/api/productos")
      .send({ titulo: "Hack" });
    expect(prodWrite.status).toBe(401);

    const catWrite = await request(app)
      .post("/api/categories")
      .send({ nombre: "Hack" });
    expect(catWrite.status).toBe(401);

    const regRes = await request(app).post("/api/register").send({
      nombre: "Escalada",
      email: "reg-escalada@test.com",
      password: "Password123!",
      rol: "administrador",
    });
    expect(regRes.status).toBe(200);
    expect(regRes.body.usuario.rol).toBe("visitante");
  });
});
