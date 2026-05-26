const session = window.readStoredSession ? window.readStoredSession() : null;
const user = session?.user || null;

if (!user) {
  window.location.href = "login.html";
}

const logoutBtn = document.getElementById("accountLogoutBtn");
const accountForm = document.getElementById("accountForm");
const accountMessage = document.getElementById("accountMessage");

const navAvatar = document.getElementById("accountNavAvatar");
const navName = document.getElementById("accountNavName");
const navEmail = document.getElementById("accountNavEmail");

const accountName = document.getElementById("accountName");
const accountEmail = document.getElementById("accountEmail");
const accountAvatarLarge = document.getElementById("accountAvatarLarge");

const fullNameInput = document.getElementById("fullName");
const emailInput = document.getElementById("email");
const phoneInput = document.getElementById("phone");
const languageInput = document.getElementById("language");
const streetAddressInput = document.getElementById("streetAddress");
const cityInput = document.getElementById("city");
const countryInput = document.getElementById("country");

function readJsonStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}");
  } catch {
    return {};
  }
}

const profileStorageId = user?.id || user?.email || "guest";
const profileStorageKey = `accountProfile:${profileStorageId}`;
const storedProfile = readJsonStorage(profileStorageKey);
const mergedProfile = {
  fullName: user?.name || "",
  email: user?.email || "",
  phone: "",
  language: "English",
  streetAddress: "",
  city: "",
  country: "",
  ...storedProfile
};

function getInitial(name) {
  return (name || "U").trim().charAt(0).toUpperCase();
}

function fillProfile(profile) {
  navAvatar.textContent = getInitial(profile.fullName);
  navName.textContent = profile.fullName || "User";
  navEmail.textContent = profile.email || "";

  accountName.textContent = profile.fullName || "User";
  accountEmail.textContent = profile.email || "";
  accountAvatarLarge.textContent = getInitial(profile.fullName);

  fullNameInput.value = profile.fullName || "";
  emailInput.value = profile.email || "";
  phoneInput.value = profile.phone || "";
  languageInput.value = profile.language || "English";
  streetAddressInput.value = profile.streetAddress || "";
  cityInput.value = profile.city || "";
  countryInput.value = profile.country || "";
}

fillProfile(mergedProfile);

accountForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const nextProfile = {
    fullName: fullNameInput.value.trim(),
    email: emailInput.value.trim(),
    phone: phoneInput.value.trim(),
    language: languageInput.value,
    streetAddress: streetAddressInput.value.trim(),
    city: cityInput.value.trim(),
    country: countryInput.value.trim()
  };

  localStorage.setItem(profileStorageKey, JSON.stringify(nextProfile));
  localStorage.setItem(
    "user",
    JSON.stringify({
      ...user,
      name: nextProfile.fullName || user.name,
      email: nextProfile.email || user.email
    })
  );

  fillProfile(nextProfile);
  accountMessage.textContent = "Account details updated.";
});

logoutBtn.addEventListener("click", () => {
  if (window.clearStoredSession) {
    window.clearStoredSession();
  } else {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  }
  window.location.href = "login.html";
});
