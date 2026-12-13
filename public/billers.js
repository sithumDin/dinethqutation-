const form = document.querySelector("#biller-form");
const select = document.querySelector("#biller-select");
const logoInput = document.querySelector("#logo-input");
const logoPreview = document.querySelector("#logo-preview");
const statusLine = document.querySelector("#status");
let billers = [];
let logo = "";

function setStatus(message, isError = false) {
  statusLine.textContent = message;
  statusLine.classList.toggle("error", isError);
}

function showLogo() {
  logoPreview.hidden = !logo;
  if (logo) logoPreview.src = logo;
}

function show(slug) {
  const biller = billers.find((item) => item.slug === slug);
  form.reset();
  select.value = slug;
  if (biller) {
    for (const [name, value] of Object.entries(biller)) {
      const field = form.elements.namedItem(name);
      if (field) field.value = Array.isArray(value) ? value.join("\n") : value;
    }
  }
  logo = biller?.logo || "";
  showLogo();
  setStatus("");
}

async function load(slug) {
  billers = await api("/api/billers");
  select.replaceChildren(
    ...billers.map((biller) => new Option(biller.name, biller.slug)),
    new Option("＋ Add a new biller", ""),
  );
  show(slug ?? billers[0]?.slug ?? "");
}

logoInput.addEventListener("change", () => {
  const [file] = logoInput.files;
  if (!file) return;
  if (file.size > 1024 * 1024) {
    logoInput.value = "";
    setStatus("The logo must be smaller than 1 MB.", true);
    return;
  }
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    logo = reader.result;
    showLogo();
  });
  reader.readAsDataURL(file);
});

select.addEventListener("change", () => show(select.value));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(form).entries());
  body.itemCategories = body.itemCategories.split("\n").map((line) => line.trim()).filter(Boolean);
  body.logo = logo;
  const slug = select.value;
  try {
    const saved = await api(slug ? `/api/billers/${encodeURIComponent(slug)}` : "/api/billers", {
      method: slug ? "PUT" : "POST",
      body,
    });
    await load(saved.slug);
    setStatus("Biller saved.");
  } catch (error) {
    setStatus(error.message, true);
  }
});

load().catch((error) => setStatus(error.message, true));
