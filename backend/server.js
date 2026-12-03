require("dotenv").config();
const app = require("./app");
const conectarDB = require("./config/db.js");

const PORT = process.env.PORT || 4000;

conectarDB();

app.listen(PORT, () => {
  console.log(`Se inició el servidor en el puerto: ${PORT}`);
  console.log(`URL: http://localhost:${PORT}/`);
});
