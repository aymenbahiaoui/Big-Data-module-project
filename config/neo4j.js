const neo4j = require("neo4j-driver");
require("dotenv").config();

const driver = neo4j.driver(
    process.env.NEO4J_URI,
    neo4j.auth.basic(
        process.env.NEO4J_USER,
        process.env.NEO4J_PASSWORD
    )
);

async function connectNeo4j() {
    await driver.verifyConnectivity();
    console.log("Neo4j connecté");
}

module.exports = { driver, connectNeo4j };