const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const express = require("express");

const User = require("../models/User");

const router = express.Router();

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function normalizeRole(user) {
  if (!user) return "user";
  if (typeof user.role === "string" && user.role.trim()) {
    return user.role.trim().toLowerCase();
  }
  if (user.isAdmin === true) {
    return "admin";
  }
  return "user";
}

function buildUserResponse(user) {
  const role = normalizeRole(user);

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role
  };
}

router.post("/register", async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: "name, email, password are required" });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Enter a valid email address" });
  }

  try {
    const existingUser = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const totalUsers = await User.countDocuments();
    const role = totalUsers === 0 ? "admin" : "user";
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      password: hashedPassword,
      role,
      isAdmin: role === "admin"
    });

    return res.status(201).json({
      message: "Registered",
      userId: String(user._id),
      role
    });
  } catch (err) {
    return res.status(500).json({ message: "DB error", error: err.message });
  }
});

router.post("/login", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "").trim();

  if (!email || !password) {
    return res.status(400).json({ message: "email and password are required" });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Enter a valid email address" });
  }

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const responseUser = buildUserResponse(user);
    const token = jwt.sign(responseUser, process.env.JWT_SECRET, { expiresIn: "7d" });

    return res.json({
      message: "Login success",
      token,
      user: responseUser
    });
  } catch (err) {
    return res.status(500).json({ message: "DB error", error: err.message });
  }
});

module.exports = router;
