
const express = require("express");
const { connectMongo } = require("../config/mongodb");
const { driver } = require("../config/neo4j");

const router = express.Router();

// Afficher les evaluations d'un utilisateur
router.get("/:userId", async (req, res) => {
    try {
        const db = await connectMongo();
        const userId = Number(req.params.userId);

        const ratings = await db.collection("ratings")
            .aggregate([
                { $match: { userId } },
                {
                    $lookup: {
                        from: "movies",
                        localField: "movieId",
                        foreignField: "movieId",
                        as: "movie"
                    }
                },
                { $unwind: "$movie" },
                {
                    $project: {
                        _id: 0,
                        userId: 1,
                        movieId: 1,
                        rating: 1,
                        timestamp: 1,
                        title: "$movie.title",
                        genres: "$movie.genres"
                    }
                },
                { $sort: { timestamp: -1 } }
            ]).toArray();

        res.json(ratings);

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Ajouter ou modifier une evaluation
router.post("/", async (req, res) => {
    const session = driver.session({
        database: process.env.NEO4J_DATABASE || "neo4j"
    });

    try {
        const db = await connectMongo();

        const userId = Number(req.body.userId);
        const movieId = Number(req.body.movieId);
        const rating = Number(req.body.rating);

        if (
            !Number.isInteger(userId) ||
            !Number.isInteger(movieId) ||
            !Number.isFinite(rating) ||
            rating < 0.5 ||
            rating > 5 ||
            rating * 2 % 1 !== 0
        ) {
            return res.status(400).json({
                error: "Utilisateur, film ou note invalide"
            });
        }

        const user = await db.collection("users")
            .findOne({ userId });

        const movie = await db.collection("movies")
            .findOne({ movieId });

        if (!user || !movie) {
            return res.status(404).json({
                error: "Utilisateur ou film introuvable"
            });
        }

        const timestamp = Math.floor(Date.now() / 1000);

        // Enregistrement dans MongoDB
        await db.collection("ratings").updateOne(
            { userId, movieId },
            {
                $set: {
                    rating,
                    timestamp
                }
            },
            { upsert: true }
        );

        // Enregistrement dans Neo4j
        await session.run(`
            MERGE (u:User {userId: $userId})
            MERGE (m:Movie {movieId: $movieId})
            SET m.title = $title
            MERGE (u)-[r:RATED]->(m)
            SET r.rating = $rating,
                r.timestamp = $timestamp
        `, {
            userId,
            movieId,
            title: movie.title,
            rating,
            timestamp
        });

        res.json({
            message: "Évaluation enregistrée avec succès"
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    } finally {
        await session.close();
    }
});

// Supprimer une evaluation
router.delete("/:userId/:movieId", async (req, res) => {
    const session = driver.session({
        database: process.env.NEO4J_DATABASE || "neo4j"
    });

    try {
        const db = await connectMongo();

        const userId = Number(req.params.userId);
        const movieId = Number(req.params.movieId);

        if (
            !Number.isInteger(userId) ||
            !Number.isInteger(movieId)
        ) {
            return res.status(400).json({
                error: "Identifiants invalides"
            });
        }

        // Suppression dans MongoDB
        await db.collection("ratings").deleteOne({
            userId,
            movieId
        });

        // Suppression dans Neo4j
        await session.run(`
            MATCH (u:User {userId: $userId})
            -[r:RATED]->
            (m:Movie {movieId: $movieId})
            DELETE r
        `, { userId, movieId });

        res.json({
            message: "Évaluation supprimée avec succès"
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    } finally {
        await session.close();
    }
});

module.exports = router;
