const request = require("supertest");
const app = require("../../app");
const {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
  createUserAndToken,
} = require("./setupDb");

describe("Catalog (Categories & Productos) Integration", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  test("Categories CRUD enforces RBAC and supports public GET", async () => {
    const { token: visitorToken } = await createUserAndToken({
      email: "vis@test.com",
      rol: "visitante",
    });
    const { token: editorToken } = await createUserAndToken({
      email: "ed@test.com",
      rol: "editor",
    });

    const unauth = await request(app)
      .post("/api/categories")
      .send({ nombre: "Living" });
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${visitorToken}`)
      .send({ nombre: "Living" });
    expect(forbidden.status).toBe(403);

    const created = await request(app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${editorToken}`)
      .send({ nombre: "Living", descripcion: "Sillones", activa: true });
    expect(created.status).toBe(201);
    const catId = created.body._id;

    const list = await request(app).get("/api/categories");
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);

    const byId = await request(app).get(`/api/categories/${catId}`);
    expect(byId.status).toBe(200);
    expect(byId.body.nombre).toBe("Living");

    const updated = await request(app)
      .put(`/api/categories/${catId}`)
      .set("Authorization", `Bearer ${editorToken}`)
      .send({ nombre: "Living Renovado", descripcion: "Actualizada", activa: true });
    expect(updated.status).toBe(200);
    expect(updated.body.nombre).toBe("Living Renovado");

    const deleted = await request(app)
      .delete(`/api/categories/${catId}`)
      .set("Authorization", `Bearer ${editorToken}`);
    expect(deleted.status).toBe(200);
  });

  test("Productos CRUD supports both Mongo _id and custom id slug", async () => {
    const { token: adminToken } = await createUserAndToken({
      email: "admin@test.com",
      rol: "administrador",
    });

    const catRes = await request(app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ nombre: "Oficina", activa: true });
    const categoryId = catRes.body._id;

    const createRes = await request(app)
      .post("/api/productos")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        id: "escritorio-costa",
        titulo: "Escritorio Costa",
        Precio: 185000,
        stock: 4,
        categoria: categoryId,
        imagen: "/images/Catalogo/Escritorio-Costa.png",
      });
    expect(createRes.status).toBe(201);
    const mongoId = createRes.body._id;

    const dupRes = await request(app)
      .post("/api/productos")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        id: "escritorio-costa",
        titulo: "Duplicado",
        Precio: 100000,
        categoria: categoryId,
      });
    expect(dupRes.status).toBe(400);

    const getByMongoId = await request(app).get(`/api/productos/${mongoId}`);
    expect(getByMongoId.status).toBe(200);
    expect(getByMongoId.body.id).toBe("escritorio-costa");

    const getBySlug = await request(app).get("/api/productos/escritorio-costa");
    expect(getBySlug.status).toBe(200);
    expect(getBySlug.body._id).toBe(mongoId);

    const putBySlug = await request(app)
      .put("/api/productos/escritorio-costa")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ Precio: 199000, stock: 8 });
    expect(putBySlug.status).toBe(200);
    expect(putBySlug.body.Precio).toBe(199000);
    expect(putBySlug.body.stock).toBe(8);

    const delBySlug = await request(app)
      .delete("/api/productos/escritorio-costa")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delBySlug.status).toBe(200);

    const afterDel = await request(app).get("/api/productos/escritorio-costa");
    expect(afterDel.status).toBe(404);
  });
});
