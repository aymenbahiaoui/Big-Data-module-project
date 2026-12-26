
const express = require("express");
const { connectMongo } = require("../config/mongodb");

const router = express.Router();

// Liste des utilisateurs
router.get("/", async (req, res) => {
    try {
        const db = await connectMongo();

        const users = await db.collection("users")
            .find({}, { projection: { _id: 0 } })
            .sort({ userId: 1 })
            .toArray();

        res.json(users);

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
