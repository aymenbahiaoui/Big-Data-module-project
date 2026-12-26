
const fs = require("fs");
const path = require("path");
const csv = require("csv-parser");
const { driver, connectNeo4j } = require("../config/neo4j");

// Lecture des fichiers CSV
function readCSV(filename) {
    return new Promise((resolve, reject) => {
        const rows = [];

        const stream = fs.createReadStream(
            path.join(__dirname, "../data", filename)
        );

        stream.on("error", reject);

        stream
            .pipe(csv())
            .on("data", row => rows.push(row))
            .on("end", () => resolve(rows))
            .on("error", reject);
    });
}

// Importation par lots
async function importBatch(session, query, rows) {
    const batchSize = 1000;

    for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize);

        await session.run(query, { rows: batch });
    }
}

async function importData() {
    const session = driver.session({
        database: process.env.NEO4J_DATABASE || "neo4j"
    });

    try {
        await connectNeo4j();

        // Lecture des CSV
        const movies = await readCSV("movies.csv");
        const ratings = await readCSV("ratings.csv");
        const tags = await readCSV("tags.csv");
        const links = await readCSV("links.csv");

        // Creation des contraintes
        await session.run(`
            CREATE CONSTRAINT movie_id IF NOT EXISTS
            FOR (m:Movie) REQUIRE m.movieId IS UNIQUE
        `);

        await session.run(`
            CREATE CONSTRAINT user_id IF NOT EXISTS
            FOR (u:User) REQUIRE u.userId IS UNIQUE
        `);

        await session.run(`
            CREATE CONSTRAINT genre_name IF NOT EXISTS
            FOR (g:Genre) REQUIRE g.name IS UNIQUE
        `);

        await session.run(`
            CREATE CONSTRAINT tag_name IF NOT EXISTS
            FOR (t:Tag) REQUIRE t.name IS UNIQUE
        `);

        console.log("Contraintes créées !");

        // Preparation des films
        const movieDocs = movies.map(row => ({
            movieId: Number(row.movieId),
            title: row.title,
            genres: row.genres.split("|")
        }));

        // Importation des films et genres
        await importBatch(session, `
            UNWIND $rows AS row

            MERGE (m:Movie {movieId: row.movieId})
            SET m.title = row.title

            FOREACH (genre IN row.genres |
                MERGE (g:Genre {name: genre})
                MERGE (m)-[:HAS_GENRE]->(g)
            )
        `, movieDocs);

        console.log("Films importés : " + movies.length);

        // Preparation des utilisateurs
        const userIds = [...new Set(
            ratings.map(row => Number(row.userId))
        )];

        const users = userIds.map(id => ({
            userId: id
        }));

        // Importation des utilisateurs
        await importBatch(session, `
            UNWIND $rows AS row
            MERGE (u:User {userId: row.userId})
        `, users);

        console.log("Utilisateurs importés : " + users.length);

        // Preparation des evaluations
        const ratingDocs = ratings.map(row => ({
            userId: Number(row.userId),
            movieId: Number(row.movieId),
            rating: Number(row.rating),
            timestamp: Number(row.timestamp)
        }));

        // Creation des relations RATED
        await importBatch(session, `
            UNWIND $rows AS row

            MATCH (u:User {userId: row.userId})
            MATCH (m:Movie {movieId: row.movieId})

            MERGE (u)-[r:RATED]->(m)

            SET r.rating = row.rating,
                r.timestamp = row.timestamp
        `, ratingDocs);

        console.log("Évaluations importées : " + ratings.length);

        // Preparation des tags
        const tagDocs = tags.map(row => ({
            userId: Number(row.userId),
            movieId: Number(row.movieId),
            tag: row.tag,
            timestamp: Number(row.timestamp)
        }));

        // Importation des tags
        await importBatch(session, `
            UNWIND $rows AS row

            MATCH (m:Movie {movieId: row.movieId})

            MERGE (t:Tag {name: row.tag})
            MERGE (m)-[:HAS_TAG]->(t)

            WITH row, m, t
            MATCH (u:User {userId: row.userId})
            MERGE (u)-[r:TAGGED {
                movieId: row.movieId,
                timestamp: row.timestamp
            }]->(t)
        `, tagDocs);

        console.log("Tags traités : " + tags.length);

        // Preparation des liens
        const linkDocs = links.map(row => ({
            movieId: Number(row.movieId),
            imdbId: row.imdbId,
            tmdbId: row.tmdbId
        }));

        // Ajout des identifiants externes
        await importBatch(session, `
            UNWIND $rows AS row

            MATCH (m:Movie {movieId: row.movieId})

            SET m.imdbId = row.imdbId,
                m.tmdbId = row.tmdbId
        `, linkDocs);

        console.log("Liens traités : " + links.length);

        console.log("Importation Neo4j terminée !");

    } catch (error) {
        console.error("Erreur :", error.message);
        process.exitCode = 1;
    } finally {
        await session.close();
        await driver.close();
    }
}

importData();
