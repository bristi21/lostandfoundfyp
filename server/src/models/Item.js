const mongoose = require("mongoose");

const itemSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["lost", "found"],
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: ""
    },
    location: {
      type: String,
      default: ""
    },
    date_reported: {
      type: Date,
      default: null
    },
    time_reported: {
      type: String,
      default: null
    },
    image_url: {
      type: String,
      default: null
    },
    imageEmbedding: {
      type: [Number],
      default: []
    },
    textEmbedding: {
      type: [Number],
      default: []
    },
    category: {
      type: String,
      default: null,
      trim: true
    },
    aiMatchingStatus: {
      type: String,
      enum: ["completed", "pending"],
      default: "pending"
    },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    status: {
      type: String,
      enum: ["open", "claimed", "resolved"],
      default: "open"
    }
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" } }
);

module.exports = mongoose.model("Item", itemSchema);
