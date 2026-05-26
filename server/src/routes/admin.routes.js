const express = require("express");
const mongoose = require("mongoose");

const Item = require("../models/Item");
const Claim = require("../models/Claim");

const auth = require("../middleware/auth");
const adminOnly = require("../middleware/admin");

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
    user_id: reporter ? String(reporter._id) : item.user_id ? String(item.user_id) : null,
    status: item.status || "open",
    created_at: item.created_at,
    updated_at: item.updated_at,
    reporter_name: reporter?.name || null,
    reporter_email: reporter?.email || null
  };
}

router.get("/items", auth, adminOnly, async (_req, res) => {
  try {
    const items = await Item.find()
      .populate("user_id", "name email")
      .sort({ created_at: -1 });

    return res.json(items.map(serializeItem));
  } catch (err) {
    return res.status(500).json({ message: "DB error", error: err.message });
  }
});

router.patch("/items/:id/status", auth, adminOnly, async (req, res) => {
  const itemId = req.params.id;
  const { status } = req.body;
  const allowed = ["open", "claimed", "resolved"];

  if (!allowed.includes(status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  if (!mongoose.Types.ObjectId.isValid(itemId)) {
    return res.status(400).json({ message: "Invalid item id" });
  }

  try {
    const item = await Item.findByIdAndUpdate(itemId, { status }, { new: true });
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    return res.json({ message: "Status updated" });
  } catch (err) {
    return res.status(500).json({ message: "DB error", error: err.message });
  }
});

router.delete("/items/:id", auth, adminOnly, async (req, res) => {
  const itemId = req.params.id;

  if (!mongoose.Types.ObjectId.isValid(itemId)) {
    return res.status(400).json({ message: "Invalid item id" });
  }

  try {
    const deletedItem = await Item.findByIdAndDelete(itemId);
    if (!deletedItem) {
      return res.status(404).json({ message: "Item not found" });
    }

    await Claim.deleteMany({ item_id: deletedItem._id });
    return res.json({ message: "Item deleted" });
  } catch (err) {
    return res.status(500).json({ message: "DB error", error: err.message });
  }
});

router.get("/items/:id/claims", auth, adminOnly, async (req, res) => {
  const itemId = req.params.id;

  if (!mongoose.Types.ObjectId.isValid(itemId)) {
    return res.status(400).json({ message: "Invalid item id" });
  }

  try {
    const claims = await Claim.find({ item_id: itemId })
      .populate("claimant_user_id", "name email")
      .sort({ created_at: -1 });

    return res.json(
      claims.map((claim) => ({
        id: String(claim._id),
        item_id: String(claim.item_id),
        claimant_user_id: claim.claimant_user_id ? String(claim.claimant_user_id._id) : null,
        claimant_name: claim.claimant_user_id?.name || null,
        claimant_email: claim.claimant_user_id?.email || null,
        message: claim.message || "",
        created_at: claim.created_at,
        updated_at: claim.updated_at
      }))
    );
  } catch (err) {
    return res.status(500).json({ message: "DB error", error: err.message });
  }
});

module.exports = router;
