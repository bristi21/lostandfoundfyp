const fs = require("fs/promises");
const path = require("path");

const COLOR_KEYWORDS = [
  "black",
  "white",
  "silver",
  "gray",
  "grey",
  "blue",
  "red",
  "green",
  "yellow",
  "gold",
  "rose gold",
  "pink",
  "purple",
  "brown",
  "tan",
  "orange",
  "beige",
  "cream",
  "navy"
];

const BRAND_KEYWORDS = [
  "apple",
  "samsung",
  "sony",
  "xiaomi",
  "oneplus",
  "boat",
  "jbl",
  "beats",
  "nike",
  "adidas",
  "puma",
  "reebok",
  "hp",
  "dell",
  "lenovo",
  "asus",
  "acer",
  "canon",
  "nikon",
  "gucci",
  "zara",
  "h&m"
];

const CATEGORY_RULES = [
  { name: "earbuds", terms: ["airpods", "earbuds", "ear buds", "earphones", "headphones", "buds"] },
  { name: "wallet", terms: ["wallet", "purse", "billfold"] },
  { name: "phone", terms: ["phone", "iphone", "android", "mobile", "smartphone"] },
  { name: "laptop", terms: ["laptop", "notebook", "macbook"] },
  { name: "bag", terms: ["bag", "backpack", "handbag", "pouch"] },
  { name: "watch", terms: ["watch", "smartwatch"] },
  { name: "keys", terms: ["key", "keys", "keychain"] },
  { name: "id", terms: ["id", "license", "citizenship", "passport", "card"] }
];

function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text) {
  return normalizeText(text)
    .split(" ")
    .filter(Boolean);
}

function jaccard(aTokens, bTokens) {
  const a = new Set(aTokens);
  const b = new Set(bTokens);
  const intersection = [...a].filter((token) => b.has(token)).length;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : intersection / union;
}

function includesPhrase(text, phrase) {
  return text.includes(normalizeText(phrase));
}

function extractKeywords(text, keywords) {
  const normalized = normalizeText(text);
  return keywords.filter((keyword) => includesPhrase(normalized, keyword));
}

function detectCategory(text) {
  const normalized = normalizeText(text);
  const match = CATEGORY_RULES.find((rule) => rule.terms.some((term) => includesPhrase(normalized, term)));
  return match ? match.name : null;
}

function getItemFingerprint(item) {
  const combined = `${item.title || ""} ${item.description || ""}`;

  return {
    category: detectCategory(combined),
    brands: extractKeywords(combined, BRAND_KEYWORDS),
    colors: extractKeywords(combined, COLOR_KEYWORDS),
    titleTokens: tokenize(item.title),
    detailTokens: tokenize(combined),
    locationTokens: tokenize(item.location)
  };
}

function hasExactOverlap(a = [], b = []) {
  return a.some((value) => b.includes(value));
}

function computeMetadataDecision(base, candidate) {
  const basePrint = getItemFingerprint(base);
  const candidatePrint = getItemFingerprint(candidate);

  if (basePrint.category && candidatePrint.category && basePrint.category !== candidatePrint.category) {
    return { isMatch: false, score: 0, reason: "different-category" };
  }

  if (basePrint.brands.length || candidatePrint.brands.length) {
    if (!basePrint.brands.length || !candidatePrint.brands.length) {
      return { isMatch: false, score: 0, reason: "brand-not-verifiable" };
    }

    if (!hasExactOverlap(basePrint.brands, candidatePrint.brands)) {
      return { isMatch: false, score: 0, reason: "different-brand" };
    }
  }

  if (basePrint.colors.length || candidatePrint.colors.length) {
    if (!basePrint.colors.length || !candidatePrint.colors.length) {
      return { isMatch: false, score: 0, reason: "color-not-verifiable" };
    }

    if (!hasExactOverlap(basePrint.colors, candidatePrint.colors)) {
      return { isMatch: false, score: 0, reason: "different-color" };
    }
  }

  const titleScore = jaccard(basePrint.titleTokens, candidatePrint.titleTokens);
  const detailScore = jaccard(basePrint.detailTokens, candidatePrint.detailTokens);

  if (Math.max(titleScore, detailScore) < 0.45) {
    return { isMatch: false, score: 0, reason: "not-specific-enough" };
  }

  const locationScore = jaccard(basePrint.locationTokens, candidatePrint.locationTokens);
  let dateScore = 0.4;

  try {
    const d1 = new Date(base.date_reported);
    const d2 = new Date(candidate.date_reported);
    const diffDays = Math.abs((d1 - d2) / (1000 * 60 * 60 * 24));
    dateScore = diffDays <= 1 ? 1 : diffDays <= 3 ? 0.7 : diffDays <= 7 ? 0.45 : 0.2;
  } catch {}

  const score = (0.7 * detailScore) + (0.15 * titleScore) + (0.1 * locationScore) + (0.05 * dateScore);

  if (score < 0.55) {
    return { isMatch: false, score, reason: "low-confidence" };
  }

  return { isMatch: true, score, reason: "metadata-match" };
}

function getMimeTypeFromExtension(imageUrl) {
  const ext = path.extname(imageUrl || "").toLowerCase();

  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

async function imageUrlToVisionInput(imageUrl) {
  if (!imageUrl) return null;

  if (imageUrl.startsWith("data:")) {
    return { type: "input_image", image_url: imageUrl };
  }

  if (imageUrl.includes("/uploads/")) {
    const filename = imageUrl.split("/uploads/")[1];
    const localPath = path.join(__dirname, "..", "..", "uploads", filename);
    const buffer = await fs.readFile(localPath);
    const mimeType = getMimeTypeFromExtension(imageUrl);
    return {
      type: "input_image",
      image_url: `data:${mimeType};base64,${buffer.toString("base64")}`
    };
  }

  return { type: "input_image", image_url: imageUrl };
}

async function verifyImagesWithAI(base, candidate) {
  if (!process.env.OPENAI_API_KEY || !base.image_url || !candidate.image_url) {
    return null;
  }

  const [baseImage, candidateImage] = await Promise.all([
    imageUrlToVisionInput(base.image_url),
    imageUrlToVisionInput(candidate.image_url)
  ]);

  const prompt = [
    "Compare these two item photos for a lost-and-found system.",
    "Return JSON only with keys: matched, confidence, reason.",
    "Set matched=true only if they are the exact same product model/variant.",
    "Brand must match exactly.",
    "Color must match exactly.",
    "If color differs, brand differs, or the item type differs, matched must be false."
  ].join(" ");

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MATCH_MODEL || "gpt-4.1-mini",
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: prompt },
            baseImage,
            candidateImage
          ]
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "item_match",
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["matched", "confidence", "reason"],
            properties: {
              matched: { type: "boolean" },
              confidence: { type: "number", minimum: 0, maximum: 1 },
              reason: { type: "string" }
            }
          }
        }
      }
    })
  });

  if (!response.ok) {
    const message = await response.text().catch(() => "AI request failed");
    throw new Error(message || "AI request failed");
  }

  const payload = await response.json();
  const outputText = payload.output_text || "{}";
  const parsed = JSON.parse(outputText);

  return {
    isMatch: Boolean(parsed.matched),
    score: Number(parsed.confidence) || 0,
    reason: parsed.reason || "ai-verified"
  };
}

async function compareItems(base, candidate) {
  const metadataDecision = computeMetadataDecision(base, candidate);
  if (!metadataDecision.isMatch) {
    return metadataDecision;
  }

  try {
    const aiDecision = await verifyImagesWithAI(base, candidate);
    if (!aiDecision) {
      return metadataDecision;
    }

    if (!aiDecision.isMatch) {
      return aiDecision;
    }

    return {
      isMatch: true,
      score: Math.max(metadataDecision.score, aiDecision.score),
      reason: "ai-and-metadata-match"
    };
  } catch (_error) {
    return metadataDecision;
  }
}

module.exports = {
  compareItems
};
