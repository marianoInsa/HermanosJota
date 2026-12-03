const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../../models/users");

function getTestMongoUri() {
  return process.env.MONGO_URI || "mongodb://127.0.0.1:27017/hermanosjota_test";
}

async function connectTestDb() {
  process.env.JWT_SECRET = process.env.JWT_SECRET || "integration-test-jwt-secret";
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(getTestMongoUri(), {
      serverSelectionTimeoutMS: 10000,
    });
  }
}

async function clearTestDb() {
  if (mongoose.connection.readyState !== 1) return;
  const collections = await mongoose.connection.db.collections();
  for (const col of collections) {
    await col.deleteMany({});
  }
}

async function disconnectTestDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

async function createUserAndToken({
  nombre = "Usuario Test",
  email = `user-${Date.now()}-${Math.random()}@test.com`,
  password = "Password123!",
  rol = "visitante",
} = {}) {
  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await User.create({
    nombreCompleto: nombre,
    email,
    clave: hashedPassword,
    rol,
  });

  const token = jwt.sign(
    {
      id: user._id.toString(),
      nombre: user.nombreCompleto,
      email: user.email,
      rol: user.rol,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  return { user, token };
}

module.exports = {
  getTestMongoUri,
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
  createUserAndToken,
};
