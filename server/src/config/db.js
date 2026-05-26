const mongoose = require("mongoose");

require("dotenv").config();

const defaultUri = "mongodb://127.0.0.1:27017/lostit";

async function connectDB() {
    const mongoUri = process.env.MONGODB_URI || defaultUri;

    try {
        await mongoose.connect(mongoUri);
        console.log("MongoDB Connected");
        console.log(`Database: ${mongoUri}`);
    } catch (err) {
        console.error("MongoDB connection failed.");
        console.error(`Database: ${mongoUri}`);
        console.error("Make sure your MongoDB server is running and reachable with this URI.");
        console.error(err);
        throw err;
    }
}

module.exports = { connectDB, mongoose };
