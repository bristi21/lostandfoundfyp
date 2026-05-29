const fs = require("fs/promises");

const rawAiServiceUrl = process.env.AI_SERVICE_URL || "http://localhost:8000";
const AI_SERVICE_URL = /^https?:\/\//i.test(rawAiServiceUrl)
  ? rawAiServiceUrl
  : `http://${rawAiServiceUrl}`;
const MATCH_THRESHOLD = Number(process.env.AI_MATCH_THRESHOLD || 0.7);
const AI_REQUEST_TIMEOUT_MS = Number(process.env.AI_REQUEST_TIMEOUT_MS || 12000);

const CATEGORY_RULES = [
  { name: "earbuds", terms: ["airpods", "earbuds", "ear buds", "earphones", "headphones", "buds"] },
  { name: "wallet", terms: ["wallet", "purse", "billfold"] },
  { name: "phone", terms: ["phone", "iphone", "android", "mobile", "smartphone"] },
  { name: "laptop", terms: ["laptop", "notebook", "macbook"] },
  { name: "bag", terms: ["bag", "backpack", "handbag", "pouch"] },
  { name: "bottle", terms: ["bottle", "water bottle", "flask", "thermos"] },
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
  return normalizeText(text).split(" ").filter(Boolean);
}

function jaccardSimilarity(aText, bText) {
  const a = new Set(tokenize(aText));
  const b = new Set(tokenize(bText));

  if (!a.size || !b.size) return 0;

  const intersection = [...a].filter((token) => b.has(token)).length;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : intersection / union;
}

function detectCategory(text) {
  const normalized = normalizeText(text);
  const match = CATEGORY_RULES.find((rule) => rule.terms.some((term) => normalized.includes(term)));
  return match ? match.name : null;
}

function cosineSimilarity(a = [], b = []) {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let aMagnitude = 0;
  let bMagnitude = 0;

  for (let i = 0; i < a.length; i += 1) {
    const av = Number(a[i]) || 0;
    const bv = Number(b[i]) || 0;
    dot += av * bv;
    aMagnitude += av * av;
    bMagnitude += bv * bv;
  }

  if (!aMagnitude || !bMagnitude) return 0;
  return dot / (Math.sqrt(aMagnitude) * Math.sqrt(bMagnitude));
}

function locationMatchScore(baseLocation, candidateLocation) {
  const baseTokens = new Set(tokenize(baseLocation));
  const candidateTokens = new Set(tokenize(candidateLocation));

  if (!baseTokens.size || !candidateTokens.size) return 0;
  return [...baseTokens].some((token) => candidateTokens.has(token)) ? 1 : 0;
}

function categoryMatchScore(baseCategory, candidateCategory) {
  if (!baseCategory || !candidateCategory) return 0;
  return baseCategory === candidateCategory ? 1 : 0;
}

function dateMatchScore(baseDate, candidateDate) {
  if (!baseDate || !candidateDate) return 0;

  const baseTime = new Date(baseDate).getTime();
  const candidateTime = new Date(candidateDate).getTime();

  if (Number.isNaN(baseTime) || Number.isNaN(candidateTime)) return 0;

  const diffDays = Math.abs(baseTime - candidateTime) / (1000 * 60 * 60 * 24);
  if (diffDays <= 1) return 1;
  if (diffDays <= 3) return 0.7;
  if (diffDays <= 7) return 0.4;
  return 0;
}

function buildCategory({ title, description, category }) {
  return normalizeText(category) || detectCategory(`${title || ""} ${description || ""}`);
}

function calculateFinalScore(base, candidate) {
  const imageSimilarity = cosineSimilarity(base.imageEmbedding, candidate.imageEmbedding);
  const textSimilarity = cosineSimilarity(base.textEmbedding, candidate.textEmbedding);
  const categoryScore = categoryMatchScore(base.category, candidate.category);
  const locationScore = locationMatchScore(base.location, candidate.location);
  const finalScore =
    (imageSimilarity * 0.5) +
    (textSimilarity * 0.3) +
    (categoryScore * 0.1) +
    (locationScore * 0.1);

  return {
    finalScore,
    imageSimilarity,
    textSimilarity,
    categoryScore,
    locationScore
  };
}

function calculatePotentialScore(base, candidate) {
  const baseCategory = base.category || buildCategory(base);
  const candidateCategory = candidate.category || buildCategory(candidate);
  const titleSimilarity = jaccardSimilarity(base.title, candidate.title);
  const detailSimilarity = jaccardSimilarity(
    `${base.title || ""} ${base.description || ""}`,
    `${candidate.title || ""} ${candidate.description || ""}`
  );
  const categoryScore = categoryMatchScore(baseCategory, candidateCategory);
  const locationScore = locationMatchScore(base.location, candidate.location);
  const dateScore = dateMatchScore(base.date_reported || base.created_at, candidate.date_reported || candidate.created_at);
  const photoScore = base.image_url && candidate.image_url ? 1 : 0;
  const finalScore =
    (titleSimilarity * 0.25) +
    (detailSimilarity * 0.25) +
    (categoryScore * 0.2) +
    (dateScore * 0.15) +
    (locationScore * 0.1) +
    (photoScore * 0.05);

  return {
    finalScore,
    titleSimilarity,
    detailSimilarity,
    categoryScore,
    locationScore,
    dateScore,
    photoScore
  };
}

function hasUsableEmbeddings(item) {
  return Array.isArray(item.imageEmbedding) &&
    item.imageEmbedding.length > 0 &&
    Array.isArray(item.textEmbedding) &&
    item.textEmbedding.length > 0;
}

async function generateEmbeddings({ imagePath, description }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_REQUEST_TIMEOUT_MS);
  const form = new FormData();
  form.append("description", description || "");

  try {
    if (imagePath) {
      const imageBuffer = await fs.readFile(imagePath);
      const imageBlob = new Blob([imageBuffer]);
      form.append("image", imageBlob, "item-image.jpg");
    }

    const response = await fetch(`${AI_SERVICE_URL}/generate-embedding`, {
      method: "POST",
      body: form,
      signal: controller.signal
    });

    if (!response.ok) {
      const message = await response.text().catch(() => "");
      throw new Error(message || `AI service returned ${response.status}`);
    }

    const data = await response.json();
    return {
      imageEmbedding: Array.isArray(data.imageEmbedding) ? data.imageEmbedding : [],
      textEmbedding: Array.isArray(data.textEmbedding) ? data.textEmbedding : []
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function findTopMatches(baseItem, ItemModel, serializeItem) {
  const targetType = baseItem.type === "lost" ? "found" : "lost";
  const candidates = await ItemModel.find({
    _id: { $ne: baseItem._id },
    type: targetType,
    status: { $in: ["open", "claimed"] }
  }).populate("user_id", "name email");

  return candidates
    .map((candidate) => {
      const canUseAiScore = baseItem.aiMatchingStatus === "completed" &&
        candidate.aiMatchingStatus === "completed" &&
        hasUsableEmbeddings(baseItem) &&
        hasUsableEmbeddings(candidate);
      const scores = canUseAiScore
        ? calculateFinalScore(baseItem, candidate)
        : calculatePotentialScore(baseItem, candidate);

      return {
        item: serializeItem(candidate),
        finalScore: Number(scores.finalScore.toFixed(4)),
        score: Number(scores.finalScore.toFixed(4)),
        imageSimilarity: Number((scores.imageSimilarity || 0).toFixed(4)),
        textSimilarity: Number((scores.textSimilarity || scores.detailSimilarity || 0).toFixed(4)),
        categoryMatch: scores.categoryScore === 1,
        locationMatch: scores.locationScore === 1,
        matched: scores.finalScore >= MATCH_THRESHOLD,
        reason: canUseAiScore ? "embedding-similarity" : "potential-metadata-match",
        matchType: canUseAiScore ? "ai" : "potential"
      };
    })
    .filter((entry) => entry.finalScore >= MATCH_THRESHOLD)
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, 5);
}

module.exports = {
  buildCategory,
  calculateFinalScore,
  calculatePotentialScore,
  findTopMatches,
  generateEmbeddings,
  hasUsableEmbeddings
};
