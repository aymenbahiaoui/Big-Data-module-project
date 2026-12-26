
const express = require("express");
const { driver } = require("../config/neo4j");

const router = express.Router();

// Recommandations personnalisees
router.get("/:userId", async (req, res) => {
    const session = driver.session({
        database: process.env.NEO4J_DATABASE || "neo4j"
    });

    try {
        const userId = Number(req.params.userId);

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                error: "Utilisateur invalide"
            });
        }

        const user = await session.run(`
            MATCH (u:User {userId: $userId})
            RETURN u
        `, { userId });

        if (user.records.length === 0) {
            return res.status(404).json({
                error: "Utilisateur introuvable"
            });
        }

        // Filtrage collaboratif
        const result = await session.run(`
            MATCH (u:User {userId: $userId})
                  -[r1:RATED]->(common:Movie)
                  <-[r2:RATED]-(other:User)

            WHERE u <> other
              AND r1.rating >= 4
              AND r2.rating >= 4

            WITH u, other, count(DISTINCT common) AS similarity

            ORDER BY similarity DESC
            LIMIT 30

            MATCH (other)-[r:RATED]->(m:Movie)

            WHERE r.rating >= 4
              AND NOT EXISTS {
                  MATCH (u)-[:RATED]->(m)
              }

            WITH m,
                 count(DISTINCT other) AS supporters,
                 avg(r.rating) AS averageRating,
                 sum(similarity * r.rating) /
                 sum(similarity) AS weightedRating

            ORDER BY supporters DESC, weightedRating DESC
            LIMIT 10

            OPTIONAL MATCH (m)-[:HAS_GENRE]->(g:Genre)

            RETURN m.movieId AS movieId,
                   m.title AS title,
                   collect(DISTINCT g.name) AS genres,
                   supporters,
                   averageRating,
                   weightedRating

            ORDER BY supporters DESC, weightedRating DESC
        `, { userId });

        function toNumber(value) {
            return typeof value === "number"
                ? value
                : value.toNumber();
        }

        const recommendations = result.records.map(record => ({
            movieId: toNumber(record.get("movieId")),
            title: record.get("title"),
            genres: record.get("genres"),
            averageRating: Number(
                record.get("averageRating").toFixed(2)
            ),
            score: Number(
                record.get("weightedRating").toFixed(2)
            ),
            supporters: toNumber(record.get("supporters")),
            reason: toNumber(record.get("supporters")) +
                " utilisateurs ayant des goûts similaires " +
                "ont apprécié ce film."
        }));

        // Completer avec des films populaires si necessaire
        if (recommendations.length < 10) {
            const excluded = recommendations.map(m => m.movieId);

            const fallback = await session.run(`
                MATCH (u:User {userId: $userId})
                MATCH (m:Movie)<-[r:RATED]-(:User)

                WHERE NOT EXISTS {
                    MATCH (u)-[:RATED]->(m)
                }
                AND NOT m.movieId IN $excluded

                WITH m,
                     avg(r.rating) AS averageRating,
                     count(r) AS totalRatings

                WHERE totalRatings >= 20

                ORDER BY averageRating DESC, totalRatings DESC
                LIMIT toInteger($remaining)

                OPTIONAL MATCH (m)-[:HAS_GENRE]->(g:Genre)

                RETURN m.movieId AS movieId,
                       m.title AS title,
                       collect(DISTINCT g.name) AS genres,
                       averageRating,
                       totalRatings

                ORDER BY averageRating DESC, totalRatings DESC
            `, {
                userId,
                excluded,
                remaining: 10 - recommendations.length
            });

            for (const record of fallback.records) {
                recommendations.push({
                    movieId: toNumber(record.get("movieId")),
                    title: record.get("title"),
                    genres: record.get("genres"),
                    averageRating: Number(
                        record.get("averageRating").toFixed(2)
                    ),
                    reason: "Film populaire et très bien noté."
                });
            }
        }

        res.json({
            userId,
            total: recommendations.length,
            recommendations
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    } finally {
        await session.close();
    }
});

module.exports = router;
