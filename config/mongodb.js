const { MongoClient } = require("mongodb");
require("dotenv").config();

const client = new MongoClient(process.env.MONGO_URI);

async function connectMongo() {
    await client.connect();
    console.log("MongoDB connecté");
    return client.db(process.env.MONGO_DB);
}

module.exports = { connectMongo, client };