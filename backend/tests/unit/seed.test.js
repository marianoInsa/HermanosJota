const { slugify, categoryFor } = require("../../scripts/seed");

describe("seed helpers", () => {
  test("slugify removes accents, lowercases, and replaces spaces/symbols", () => {
    expect(slugify("Sofá Patagonia")).toBe("sofa-patagonia");
    expect(slugify("Sillón Copacabana & Co.")).toBe("sillon-copacabana-co");
    expect(slugify("  Mesa de Noche  ")).toBe("mesa-de-noche");
  });

  test("categoryFor maps product filenames to expected categories", () => {
    expect(categoryFor("Escritorio-Costa.png")).toBe("Oficina");
    expect(categoryFor("Silla-de-Trabajo-Belgrano.png")).toBe("Oficina");
    expect(categoryFor("Cama-Neuquen.png")).toBe("Dormitorio");
    expect(categoryFor("Mesa-de-Noche-Aconcagua.png")).toBe("Dormitorio");
    expect(categoryFor("Mesa-Comedor-Pampa.png")).toBe("Comedor");
    expect(categoryFor("Sillas-Córdoba.png")).toBe("Comedor");
    expect(categoryFor("Sofá-Patagonia.png")).toBe("Living");
  });
});
