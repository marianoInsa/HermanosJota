const request = require("supertest");
const app = require("../../app");
const User = require("../../models/users");
const {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
  createUserAndToken,
} = require("./setupDb");

describe("Auth & Users Integration", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  test("GET /health returns 200 and connected state", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "ok",
      db: "connected",
      readyState: 1,
    });
  });

  test("POST /api/register forces rol=visitante and rejects duplicate email", async () => {
    const res = await request(app).post("/api/register").send({
      nombre: "Nuevo Cliente",
      email: "cliente@test.com",
      password: "Password123!",
      rol: "administrador",
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.usuario).toMatchObject({
      nombre: "Nuevo Cliente",
      email: "cliente@test.com",
      rol: "visitante",
    });

    const dup = await request(app).post("/api/register").send({
      nombre: "Otro",
      email: "cliente@test.com",
      password: "Password123!",
    });
    expect(dup.status).toBe(400);
  });

  test("POST /api/login returns JWT on valid credentials and 401 on wrong password", async () => {
    await createUserAndToken({
      email: "login@test.com",
      password: "CorrectPassword1!",
      rol: "visitante",
    });

    const bad = await request(app).post("/api/login").send({
      email: "login@test.com",
      password: "WrongPassword!",
    });
    expect(bad.status).toBe(401);

    const ok = await request(app).post("/api/login").send({
      email: "login@test.com",
      password: "CorrectPassword1!",
    });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
    expect(ok.body.usuario.email).toBe("login@test.com");
  });

  test("GET & PUT /api/usuario updates allowlisted profile fields and ignores rol/email", async () => {
    const { user, token } = await createUserAndToken({
      email: "perfil@test.com",
      rol: "visitante",
    });

    const getRes = await request(app)
      .get("/api/usuario")
      .set("Authorization", `Bearer ${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.usuario.email).toBe("perfil@test.com");
    expect(getRes.body.usuario.clave).toBeUndefined();

    const putRes = await request(app)
      .put("/api/usuario")
      .set("Authorization", `Bearer ${token}`)
      .send({
        nombreCompleto: "Nombre Actualizado",
        telefono: "1155554444",
        rol: "administrador",
        email: "hacked@test.com",
      });
    expect(putRes.status).toBe(200);
    expect(putRes.body.usuario.nombreCompleto).toBe("Nombre Actualizado");
    expect(putRes.body.usuario.telefono).toBe("1155554444");
    expect(putRes.body.usuario.rol).toBe("visitante");
    expect(putRes.body.usuario.email).toBe("perfil@test.com");

    const dbUser = await User.findById(user._id);
    expect(dbUser.rol).toBe("visitante");
  });

  test("Admin user routes enforce 401/403 and allow administrador", async () => {
    const { token: visitorToken } = await createUserAndToken({
      email: "v@test.com",
      rol: "visitante",
    });
    const { user: targetUser } = await createUserAndToken({
      email: "target@test.com",
      rol: "visitante",
    });
    const { token: adminToken } = await createUserAndToken({
      email: "admin@test.com",
      rol: "administrador",
    });

    const noAuth = await request(app).get("/api/users");
    expect(noAuth.status).toBe(401);

    const forbidden = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${visitorToken}`);
    expect(forbidden.status).toBe(403);

    const listOk = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(listOk.status).toBe(200);
    expect(listOk.body.length).toBe(3);

    const roleOk = await request(app)
      .put(`/api/users/role/${targetUser._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ rol: "editor" });
    expect(roleOk.status).toBe(200);

    const delOk = await request(app)
      .delete(`/api/users/${targetUser._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delOk.status).toBe(200);
  });
});
