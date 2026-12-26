
const express = require("express");
const { connectMongo } = require("../config/mongodb");

const router = express.Router();

// Catalogue, recherche et filtrage
router.get("/", async (req, res) => {
    try {
        const db = await connectMongo();

        const search = req.query.search || "";
        const genre = req.query.genre || "";
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = 24;

        const filter = {};

        if (search) {
            const escaped = search.replace(
                /[.*+?^${}()|[\]\\]/g, "\\$&"
            );
            filter.title = {
                $regex: escaped,
                $options: "i"
            };
        }

        if (genre) {
            filter.genres = genre;
        }

        const movies = await db.collection("movies")
            .find(filter)
            .sort({ movieId: 1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .toArray();

        const total = await db.collection("movies")
            .countDocuments(filter);

        res.json({
            movies,
            total,
            page,
            totalPages: Math.ceil(total / limit)
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Liste des genres
router.get("/genres", async (req, res) => {
    try {
        const db = await connectMongo();

        const genres = await db.collection("movies")
            .distinct("genres");

        res.json(genres.sort());

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Details d'un film
router.get("/:id", async (req, res) => {
    try {
        const db = await connectMongo();
        const movieId = Number(req.params.id);

        const movie = await db.collection("movies")
            .findOne({ movieId });

        if (!movie) {
            return res.status(404).json({
                error: "Film introuvable"
            });
        }

        const stats = await db.collection("ratings")
            .aggregate([
                { $match: { movieId } },
                {
                    $group: {
                        _id: null,
                        averageRating: { $avg: "$rating" },
                        totalRatings: { $sum: 1 }
                    }
                }
            ]).toArray();

        const links = await db.collection("links")
            .findOne({ movieId });

        res.json({
            ...movie,
            averageRating: stats[0]?.averageRating || 0,
            totalRatings: stats[0]?.totalRatings || 0,
            links
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
