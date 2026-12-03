require("dotenv").config();

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/users");
const Category = require("../models/categories");
const Producto = require("../models/producto");

const CATEGORIES = [
  { nombre: "Living", descripcion: "Sillones, sofás y mesas de living", activa: true },
  { nombre: "Dormitorio", descripcion: "Camas y mesas de noche", activa: true },
  { nombre: "Oficina", descripcion: "Escritorios y sillas de trabajo", activa: true },
  { nombre: "Comedor", descripcion: "Mesas y sillas de comedor", activa: true },
];

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function categoryFor(fileName) {
  const name = fileName.toLowerCase();
  if (name.includes("trabajo") || name.includes("escritorio")) return "Oficina";
  if (name.includes("cama") || name.includes("mesa-de-noche")) return "Dormitorio";
  if (name.includes("comedor") || name.includes("sillas")) return "Comedor";
  return "Living";
}

async function seed() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI no está definido");
  }

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 20000 });
  console.log("Conectado a MongoDB");

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new Error("ADMIN_EMAIL y ADMIN_PASSWORD deben estar definidos en backend/.env");
  }

  const existingAdmin = await User.findOne({ email: adminEmail });

  if (!existingAdmin) {
    await User.create({
      nombreCompleto: "Administrador Local",
      email: adminEmail,
      clave: await bcrypt.hash(adminPassword, 10),
      rol: "administrador",
    });
    console.log(`Admin creado: ${adminEmail}`);
  } else if (existingAdmin.rol !== "administrador") {
    existingAdmin.rol = "administrador";
    await existingAdmin.save();
    console.log(`Rol de admin actualizado: ${adminEmail}`);
  } else {
    console.log(`Admin existente: ${adminEmail}`);
  }

  const categoryIds = {};
  for (const category of CATEGORIES) {
    const doc = await Category.findOneAndUpdate(
      { nombre: category.nombre },
      { $setOnInsert: category },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    categoryIds[category.nombre] = doc._id;
  }
  console.log(`Categorías aseguradas: ${Object.keys(categoryIds).length}`);

  const catalogDir = path.join(__dirname, "..", "public", "images", "Catalogo");
  const hoverDir = path.join(__dirname, "..", "public", "images", "Catalogo-Hover");
  const images = fs
    .readdirSync(catalogDir)
    .filter((file) => /\.(png|jpe?g|webp)$/i.test(file))
    .sort();

  for (const [index, file] of images.entries()) {
    const title = path.parse(file).name.replace(/-/g, " ");
    const id = slugify(title);
    const hoverFile = fs.existsSync(path.join(hoverDir, file)) ? file : null;

    await Producto.findOneAndUpdate(
      { id },
      {
        $set: {
          titulo: title,
          descripcion: `${title} de Hermanos Jota.`,
          Precio: 150000 + index * 25000,
          categoria: categoryIds[categoryFor(file)],
          stock: 5 + index,
          masVendidos: index < 4,
          imagen: `/images/Catalogo/${file}`,
          imagenHover: hoverFile
            ? `/images/Catalogo-Hover/${hoverFile}`
            : `/images/Catalogo/${file}`,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  console.log(`Productos asegurados: ${images.length}`);
  await mongoose.disconnect();
}

if (require.main === module) {
  seed().catch(async (error) => {
    console.error("Seed falló:", error.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}

module.exports = { slugify, categoryFor, CATEGORIES, seed };
