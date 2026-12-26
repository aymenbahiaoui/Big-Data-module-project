
const fs = require("fs");
const path = require("path");
const csv = require("csv-parser");
const { connectMongo, client } = require("../config/mongodb");

// Fonction de lecture des fichiers CSV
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

async function importData() {
    try {
        const db = await connectMongo();

        // Lecture des fichiers CSV
        const movies = await readCSV("movies.csv");
        const ratings = await readCSV("ratings.csv");
        const tags = await readCSV("tags.csv");
        const links = await readCSV("links.csv");

        // Transformation des films
        const movieDocs = movies.map(row => ({
            movieId: Number(row.movieId),
            title: row.title,
            genres: row.genres.split("|")
        }));

        // Transformation des evaluations
        const ratingDocs = ratings.map(row => ({
            userId: Number(row.userId),
            movieId: Number(row.movieId),
            rating: Number(row.rating),
            timestamp: Number(row.timestamp)
        }));

        // Creation des utilisateurs
        const userIds = [...new Set(
            ratingDocs.map(row => row.userId)
        )];

        const userDocs = userIds.map(id => ({
            userId: id,
            createdAt: new Date()
        }));

        // Transformation des tags
        const tagDocs = tags.map(row => ({
            userId: Number(row.userId),
            movieId: Number(row.movieId),
            tag: row.tag,
            timestamp: Number(row.timestamp)
        }));

        // Transformation des liens
        const linkDocs = links.map(row => ({
            movieId: Number(row.movieId),
            imdbId: row.imdbId,
            tmdbId: row.tmdbId
        }));

        // Collections MongoDB
        const collections = {
            movies: movieDocs,
            ratings: ratingDocs,
            users: userDocs,
            tags: tagDocs,
            links: linkDocs
        };

        // Importation des donnees
        for (const [name, documents] of Object.entries(collections)) {
            const collection = db.collection(name);

            if (await collection.countDocuments() === 0) {
                await collection.insertMany(documents);
                console.log(name + " : " + documents.length + " importés");
            } else {
                console.log(name + " : déjà importés");
            }
        }

        // Creation des index
        await db.collection("movies").createIndex(
            { movieId: 1 },
            { unique: true }
        );

        await db.collection("users").createIndex(
            { userId: 1 },
            { unique: true }
        );

        await db.collection("ratings").createIndex(
            { userId: 1, movieId: 1 },
            { unique: true }
        );

        await db.collection("ratings").createIndex(
            { movieId: 1 }
        );

        console.log("Index créés avec succès !");
        console.log("Importation MongoDB terminée !");

    } catch (error) {
        console.error("Erreur :", error.message);
        process.exitCode = 1;
    } finally {
        await client.close();
    }
}

importData();
