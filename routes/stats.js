
const express = require("express");
const { connectMongo } = require("../config/mongodb");

const router = express.Router();

router.get("/", async (req, res) => {
    try {
        const db = await connectMongo();

        // Statistiques generales
        const totalMovies = await db.collection("movies")
            .countDocuments();

        const totalUsers = await db.collection("users")
            .countDocuments();

        const totalRatings = await db.collection("ratings")
            .countDocuments();

        // Note moyenne globale
        const average = await db.collection("ratings")
            .aggregate([
                {
                    $group: {
                        _id: null,
                        averageRating: { $avg: "$rating" }
                    }
                }
            ]).toArray();

        // Genres les plus populaires
        const popularGenres = await db.collection("ratings")
            .aggregate([
                {
                    $lookup: {
                        from: "movies",
                        localField: "movieId",
                        foreignField: "movieId",
                        as: "movie"
                    }
                },
                { $unwind: "$movie" },
                { $unwind: "$movie.genres" },
                {
                    $group: {
                        _id: "$movie.genres",
                        count: { $sum: 1 }
                    }
                },
                { $sort: { count: -1 } },
                { $limit: 10 },
                {
                    $project: {
                        _id: 0,
                        genre: "$_id",
                        count: 1
                    }
                }
            ]).toArray();

        // Top 10 des films les mieux notes
        const topMovies = await db.collection("ratings")
            .aggregate([
                {
                    $group: {
                        _id: "$movieId",
                        averageRating: { $avg: "$rating" },
                        totalRatings: { $sum: 1 }
                    }
                },
                {
                    $match: {
                        totalRatings: { $gte: 20 }
                    }
                },
                {
                    $sort: {
                        averageRating: -1,
                        totalRatings: -1
                    }
                },
                { $limit: 10 },
                {
                    $lookup: {
                        from: "movies",
                        localField: "_id",
                        foreignField: "movieId",
                        as: "movie"
                    }
                },
                { $unwind: "$movie" },
                {
                    $project: {
                        _id: 0,
                        movieId: "$_id",
                        title: "$movie.title",
                        genres: "$movie.genres",
                        averageRating: {
                            $round: ["$averageRating", 2]
                        },
                        totalRatings: 1
                    }
                }
            ]).toArray();

        res.json({
            totalMovies,
            totalUsers,
            totalRatings,
            averageRating: Number(
                (average[0]?.averageRating || 0).toFixed(2)
            ),
            popularGenres,
            topMovies
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});

module.exports = router;
