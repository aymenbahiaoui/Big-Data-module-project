
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const { connectMongo } = require("./config/mongodb");
const { connectNeo4j } = require("./config/neo4j");

const moviesRoutes = require("./routes/movies");
const usersRoutes = require("./routes/users");
const ratingsRoutes = require("./routes/ratings");
const recommendationsRoutes = require("./routes/recommendations");
const statsRoutes = require("./routes/stats");
const postersRoutes = require("./routes/posters");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

// Route de test
app.get("/api/test", (req, res) => {
    res.json({ message: "MovieRecom fonctionne !" });
});

// API REST
app.use("/api/movies", moviesRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/ratings", ratingsRoutes);
app.use("/api/recommendations", recommendationsRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/posters", postersRoutes);

// Demarrage du serveur
async function start() {
    try {
        await connectMongo();
        await connectNeo4j();

        const port = process.env.PORT || 3000;

        app.listen(port, () => {
            console.log("Serveur : http://localhost:" + port);
        });

    } catch (error) {
        console.error("Erreur :", error.message);
        process.exit(1);
    }
}

start();
