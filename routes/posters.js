
const express = require("express");
const { connectMongo } = require("../config/mongodb");

const router = express.Router();

// Cache pour eviter les appels repetitifs a TMDB
const cache = new Map();

router.get("/:movieId", async (req, res) => {
    try {
        const movieId = Number(req.params.movieId);

        if (!Number.isInteger(movieId) || movieId <= 0) {
            return res.status(400).json({
                error: "Identifiant invalide"
            });
        }

        // Verifier le cache
        if (cache.has(movieId)) {
            return res.json(cache.get(movieId));
        }

        const db = await connectMongo();

        // Recuperer l'identifiant TMDB depuis MongoDB
        const link = await db.collection("links")
            .findOne({ movieId });

        if (!link || !link.tmdbId) {
            return res.json({ poster: null });
        }

        const apiKey = process.env.TMDB_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                error: "Clé API TMDB manquante"
            });
        }

        // Appel de l'API TMDB
        const url =
            `https://api.themoviedb.org/3/movie/${link.tmdbId}` +
            `?api_key=${encodeURIComponent(apiKey)}&language=fr-FR`;

        const response = await fetch(url, {
            signal: AbortSignal.timeout(10000)
        });

        if (response.status === 404) {
            return res.json({ poster: null });
        }

        if (!response.ok) {
            return res.status(502).json({
                error: "Erreur TMDB : " + response.status
            });
        }

        const movie = await response.json();

        const result = {
            poster: movie.poster_path
                ? "https://image.tmdb.org/t/p/w342" +
                  movie.poster_path
                : null,

            backdrop: movie.backdrop_path
                ? "https://image.tmdb.org/t/p/w780" +
                  movie.backdrop_path
                : null,

            overview: movie.overview || "",
            releaseDate: movie.release_date || "",
            runtime: movie.runtime || 0
        };

        cache.set(movieId, result);

        res.json(result);

    } catch (error) {
        console.error("Erreur TMDB :", error.message);

        res.status(502).json({
            error: "Impossible de récupérer l'affiche"
        });
    }
});

module.exports = router;
