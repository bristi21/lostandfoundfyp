const express = require("express");
const mongoose = require("mongoose");

const Item = require("../models/Item");
const User = require("../models/User");
const Claim = require("../models/Claim");
const { buildCategory, findTopMatches, generateEmbeddings, hasUsableEmbeddings } = require("../services/aiMatcher");
const upload = require("../middleware/upload");

const router = express.Router();

function serializeItem(itemDoc) {
  const item = itemDoc.toObject ? itemDoc.toObject() : itemDoc;
  const reporter = item.user_id && typeof item.user_id === "object" ? item.user_id : null;

  return {
    id: String(item._id),
    type: item.type,
    title: item.title,
    description: item.description || "",
    location: item.location || "",
    date_reported: item.date_reported,
    time_reported: item.time_reported || null,
    image_url: item.image_url || null,
    category: item.category || null,
    aiMatchingStatus: item.aiMatchingStatus || "pending",
    user_id: reporter ? String(reporter._id) : item.user_id ? String(item.user_id) : null,
    status: item.status || "open",
    created_at: item.created_at,
    updated_at: item.updated_at,
    reporter_name: reporter?.name || null,
    reporter_email: reporter?.email || null
  };
}

router.post("/", upload.single("image_file"), async (req, res) => {
  const { type, title, description, location, date_reported, time_reported, image_url, user_id, category } = req.body;
  const uploadedImageUrl = req.file
    ? `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`
    : null;
  const finalImageUrl = uploadedImageUrl || image_url || null;

  if (!type || !title) {
    return res.status(400).json({ message: "type and title are required" });
  }

  if (type !== "lost" && type !== "found") {
    return res.status(400).json({ message: "type must be 'lost' or 'found'" });
  }

  try {
    let ownerId = null;
    if (user_id && mongoose.Types.ObjectId.isValid(user_id)) {
      const owner = await User.findById(user_id).select("_id");
      ownerId = owner ? owner._id : null;
    }

    const normalizedTitle = String(title).trim();
    const normalizedDescription = description || "";
    const itemCategory = buildCategory({
      title: normalizedTitle,
      description: normalizedDescription,
      category
    });
    let imageEmbedding = [];
    let textEmbedding = [];
    let aiMatchingStatus = "pending";
    let aiError = null;

    try {
      const embeddings = await generateEmbeddings({
        imagePath: req.file?.path || null,
        description: `${normalizedTitle}. ${normalizedDescription}`.trim()
      });
      imageEmbedding = embeddings.imageEmbedding;
      textEmbedding = embeddings.textEmbedding;
      aiMatchingStatus = hasUsableEmbeddings({ imageEmbedding, textEmbedding }) ? "completed" : "pending";
      if (aiMatchingStatus === "pending") {
        aiError = "AI service did not return both image and text embeddings";
      }
    } catch (err) {
      aiMatchingStatus = "pending";
      aiError = err.message || "AI service unavailable";
    }

    const item = await Item.create({
      type,
      title: normalizedTitle,
      description: normalizedDescription,
      location: location || "",
      date_reported: date_reported || null,
      time_reported: time_reported || null,
      image_url: finalImageUrl,
      imageEmbedding,
      textEmbedding,
      category: itemCategory,
      aiMatchingStatus,
      user_id: ownerId
    });

    const matches = await findTopMatches(item, Item, serializeItem);

    return res.status(201).json({
      message: "Item created",
      itemId: String(item._id),
      aiMatchingStatus,
      aiError,
      matches
    });
  } catch (err) {
    return res.status(500).json({ message: "DB error", error: err.message });
  }
});

router.get("/", async (req, res) => {
  const { type } = req.query;
  const filter = {};

  if (type === "lost" || type === "found") {
    filter.type = type;
  }

  try {
    const items = await Item.find(filter)
      .populate("user_id", "name email")
      .sort({ created_at: -1 });

    return res.json(items.map(serializeItem));
  } catch (err) {
    return res.status(500).json({ message: "DB error", error: err.message });
  }
});

router.post("/:id/claim", async (req, res) => {
  const itemId = req.params.id;
  const { claimant_user_id, message } = req.body;

  if (!claimant_user_id) {
    return res.status(400).json({ message: "claimant_user_id is required" });
  }

  if (!mongoose.Types.ObjectId.isValid(itemId) || !mongoose.Types.ObjectId.isValid(claimant_user_id)) {
    return res.status(400).json({ message: "Invalid item or claimant id" });
  }

  try {
    const [item, claimant] = await Promise.all([
      Item.findById(itemId),
      User.findById(claimant_user_id)
    ]);

    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    if (!claimant) {
      return res.status(404).json({ message: "Claimant not found" });
    }

    if (item.status !== "open") {
      return res.status(409).json({ message: "This item is no longer available for claim" });
    }

    const claim = await Claim.create({
      item_id: item._id,
      claimant_user_id: claimant._id,
      message: message || ""
    });

    item.status = "claimed";
    await item.save();

    return res.status(201).json({
      message: "Claim submitted",
      claimId: String(claim._id)
    });
  } catch (err) {
    return res.status(500).json({ message: "DB error", error: err.message });
  }
});

router.get("/:id/matches", async (req, res) => {
  const itemId = req.params.id;

  if (!mongoose.Types.ObjectId.isValid(itemId)) {
    return res.status(400).json({ message: "Invalid item id" });
  }

  try {
    const base = await Item.findById(itemId);
    if (!base) {
      return res.status(404).json({ message: "Item not found" });
    }

    const matches = await findTopMatches(base, Item, serializeItem);

    return res.json({
      aiMatchingStatus: base.aiMatchingStatus || "pending",
      matches
    });
  } catch (err) {
    return res.status(500).json({ message: "DB error", error: err.message });
  }
});

module.exports = router;
