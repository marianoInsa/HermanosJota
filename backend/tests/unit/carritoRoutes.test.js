const request = require("supertest");
const app = require("../../app");

describe("carritoRoutes", () => {
  test("GET returns empty array initially for a user", async () => {
    const res = await request(app).get("/api/carrito/cliente-uno@test.com");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test("POST rejects non-array payloads with 400", async () => {
    const res = await request(app)
      .post("/api/carrito/cliente-uno@test.com")
      .send({ item: "invalido" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "El carrito debe ser un array" });
  });

  test("POST saves cart array, GET retrieves it, DELETE empties it", async () => {
    const user = "cliente-dos@test.com";
    const items = [{ id: "sofa-patagonia", cantidad: 2, Precio: 150000 }];

    const postRes = await request(app).post(`/api/carrito/${user}`).send(items);
    expect(postRes.status).toBe(200);
    expect(postRes.body).toEqual({ success: true, carrito: items });

    const getRes = await request(app).get(`/api/carrito/${user}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body).toEqual(items);

    const delRes = await request(app).delete(`/api/carrito/${user}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body).toEqual({ success: true });

    const afterDelRes = await request(app).get(`/api/carrito/${user}`);
    expect(afterDelRes.body).toEqual([]);
  });

  test("special keys like __proto__ or constructor do not pollute Object.prototype", async () => {
    const res = await request(app)
      .post("/api/carrito/__proto__")
      .send([{ id: "silla", cantidad: 1 }]);

    expect(res.status).toBe(200);
    expect(({}).polluted).toBeUndefined();
    expect(Array.isArray(res.body.carrito)).toBe(true);
  });
});
