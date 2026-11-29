const mongoose = require("mongoose");

let isListenerRegistered = false;

const connectDB = async () => {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI environment variable is not configured.");
    }

    if (!isListenerRegistered) {
        mongoose.connection.on("error", (err) => {
            console.error("MongoDB connection error:", err.message);
        });
        isListenerRegistered = true;
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB Connected");
};

module.exports = connectDB;