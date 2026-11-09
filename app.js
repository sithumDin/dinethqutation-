const form = document.querySelector("#quotation-form");
const itemsContainer = document.querySelector("#line-items");
const previewItems = document.querySelector("#preview-items");
const saveStatus = document.querySelector("#save-status");
const savedClientSelect = document.querySelector("#saved-client-select");
const clientStatus = document.querySelector("#client-status");
const removeClientButton = document.querySelector("#remove-client-button");
const emailRecipientDialog = document.querySelector("#email-recipient-dialog");
const emailRecipientForm = document.querySelector("#email-recipient-form");
const billToRecipientOption = document.querySelector("#bill-to-recipient");
const billToRecipientAddress = document.querySelector("#bill-to-recipient-address");
const otherRecipientOption = document.querySelector("#other-recipient");
const otherRecipientEmail = document.querySelector("#other-recipient-email");

const companyProfiles = {
  hokusei: {
    name: "Hokusei International Pvt Ltd",
    logo: "assets/hokusei-logo.png",
    email: "hokuseimahesh@gmail.com",
    address: "No: 103, Negombo Road, Pannala",
    phone: "+94 773 693 668",
    registration: "PV 9293",
    vat: "114330400-7000",
    bankName: "Bank Of Ceylon",
    accountNumber: "3003725",
    bankBranch: "Pannala",
  },
  "rm-punchimenike": {
    name: "R M Punchimenike",
    logo: "assets/rm-punchimenike-logo.png",
    email: "hokuseimahesh@gmail.com",
    address: "No: 103, Negombo Road, Pannala",
    phone: "+94 773 693 668",
    registration: "PV 9293",
    vat: "",
    bankName: "Bank Of Ceylon",
    accountNumber: "3003228",
    bankBranch: "Pannala",
  },
  "jayalath-rice-mills": {
    name: "Jayalath Rice Mills",
    logo: "assets/jayalath-rice-mills-logo.png",
    email: "",
    address: "Giriulla Road, Pannala",
    phone: "076 180 0684",
    registration: "",
    vat: "",
    bankName: "",
    accountNumber: "",
    bankBranch: "",
    unit: "Kg",
    itemCategories: [
      "Samba",
      "Keeri Samba",
      "Nadu",
      "Red Nadu",
      "White Nadu",
      "Red Kekulu",
      "White Kekulu",
    ],
  },
};
const companyId = new URLSearchParams(window.location.search).get("company");
const companyProfile = Object.hasOwn(companyProfiles, companyId) ? companyProfiles[companyId] : null;
const storageNamespace = companyProfile && companyId !== "hokusei" ? `-${companyId}` : "";
const storageKey = `quotation-studio-draft-v2${storageNamespace}`;
const clientsStorageKey = `quotation-studio-clients-v1${storageNamespace}`;
const seededClientsStorageKey = `quotation-studio-seeded-clients-v1${storageNamespace}`;

const defaults = {
  currency: "LKR",
  taxRate: "18",
  number: "26JUN_BENJ_026",
  documentTitle: "TAX INVOICE",
  accountNumber: companyProfile ? companyProfile.accountNumber : "3003725",
};

const defaultClients = [
  { name: "Best Pacific Textiles Lanka", phone: "+94 312 030 400", address: "Makandura, Gonawila" },
  { name: "Nestle Lanka Ltd", phone: "+94 117 794 500", address: "TB Jayah Mawatha, 440, Colombo 10" },
  { name: "Botanicoir Lanka Pvt Ltd", phone: "+94 312 258 449", address: "Jankurawela, Yogiyana, Dankotuwa", vat: "114446556" },
  { name: "MAS Intimates - Casualline", phone: "+94 374 699 957", address: "Export Processing Zone, Kandy Road, Mawathagama" },
  { name: "Browns Group Industrial Park Ltd", phone: "+94 112 663 000", address: "Rahula Mawatha, Minuwangoda Road, Andiambalama", vat: "204000522" },
  { name: "Recogen (Pvt) Limited", phone: "+94 112 627 000", address: "400, Deans Road, Colombo 10", vat: "134007249" },
  { name: "Global Rubber Industries Pvt Ltd", phone: "+94 112 598 831", address: "No 28, Joseph's Lane, Colombo 04" },
  { name: "Jaindi Exports Pvt Ltd", phone: "+94 312 265 607", address: "No. 47, Industrial Estate, Dankotuwa" },
  { name: "Kandetiya Agro Products Pvt Ltd", phone: "+94 312 297 338", address: "Industrial Park, Makandura, Gonawila", vat: "101049159" },
  { name: "Jaysons Warehousing Pvt Ltd", phone: "+94 777 422 922", address: "Badalgam Estate, Badalgama" },
  { name: "Jacobi Carbons Lanka (Pvt) Ltd", phone: "+94 112 577 255", address: "1A, 2nd Floor, Unity Place, Inner Flower Road, Colombo 03", vat: "114423998-7000" },
  { name: "MAS Fabrics PVT Limited - Matrix", phone: "+94 354 769 700", address: "MAS Fabric Park, Kurunegala Rd, Thulhiriya", vat: "174877734-7000" },
  { name: "Lankem Ceylon PLC", phone: "+943 756 470 002", address: "Industrial Zone West, Makadura, Gonavila" },
  { name: "Keells Food Products PLC", phone: "+94 374 933 250", address: "Kandetiya Road, Makandura" },
  { name: "TRISCHEL FABRIC (PVT) LTD", phone: "+94 114 768 720", address: "MAS Fabric Park, Kurunegala Road, Thulhiriya" },
  { name: "Metshu Exports (Pvt) Ltd", phone: "+94 312 298 633", address: "Daraluwa, Daraluwa" },
  { name: "NDC Exports Pvt Ltd", phone: "+94 372 285 774", address: "Nadalagamuwa, Wadumunnegedara" },
  { name: "Nestle Lanka Ltd (Makandura Branch)", phone: "+94 117 794 500", address: "Makandura, Gonawila" },
  { name: "OMAGA LINE LTD", phone: "+94 112 565 951", address: "Irabadagama, Sandalankawa" },
  { name: "Unichela Pvt Ltd - Thurulie Division", phone: "+94 354 768 601", address: "MAS Fabric Park, Kurunegala Rd, Thulhiriya", vat: "114028720-7000" },
  { name: "MAS Intimates - Slimtex Division", phone: "+94 374 942 222", address: "No: 134, Lionel Jayathilake Mawatha, Kuliyapitiya" },
  { name: "Silvermill Group of Companies (Pvt) Ltd", phone: "+94 337 389 377", address: "Loluwagoda Mills, Loluwagoda" },
  { name: "Wanasinghe Holdings Pvt Ltd", phone: "+94 372 245 325", address: "Bowaththa-Siripella Road, Yakvila", vat: "101225933" },
];

function makeLineItem(item = {}) {
  const row = document.createElement("div");
  row.className = "line-row";

  const reference = document.createElement("input");
  reference.type = "text";
  reference.placeholder = "1";
  reference.setAttribute("aria-label", "Item reference");
  reference.value = item.ref ?? "";

  const description = companyProfile?.itemCategories
    ? document.createElement("select")
    : document.createElement("textarea");
  if (description instanceof HTMLSelectElement) {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select rice";
    description.append(placeholder);
    companyProfile.itemCategories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      description.append(option);
    });
  } else {
    description.rows = 1;
    description.placeholder = "Description";
  }
  description.setAttribute("aria-label", "Item description");
  description.value = item.description ?? "";

  const quantity = document.createElement("input");
  quantity.type = "number";
  quantity.min = "0";
  quantity.step = "any";
  quantity.value = item.quantity ?? "1";
  quantity.setAttribute("aria-label", "Quantity");

  const price = document.createElement("input");
  price.type = "number";
  price.min = "0";
  price.step = "0.01";
  price.placeholder = "0.00";
  price.value = item.price ?? "";
  price.setAttribute("aria-label", "Unit price");

  const unit = document.createElement("input");
  unit.type = "text";
  unit.placeholder = companyProfile?.unit || "Day";
  unit.value = item.unit || companyProfile?.unit || "";
  unit.readOnly = Boolean(companyProfile?.unit);
  unit.setAttribute("aria-label", "Price unit");

  const amount = document.createElement("span");
  amount.className = "line-amount";
  amount.textContent = "LKR 0.00";

  const remove = document.createElement("button");
  remove.className = "remove-item";
  remove.type = "button";
  remove.setAttribute("aria-label", "Remove item");
  remove.textContent = "×";
  remove.addEventListener("click", () => {
    if (itemsContainer.children.length === 1) {
      reference.value = "";
      description.value = "";
      quantity.value = "1";
      price.value = "";
      unit.value = companyProfile?.unit || "";
    } else {
      row.remove();
    }
    updatePreview();
  });

  for (const input of [reference, description, quantity, price, unit]) {
    input.addEventListener("input", updatePreview);
  }

  row.append(reference, description, quantity, price, unit, amount, remove);
  itemsContainer.append(row);
}

function getCurrency() {
  return form.elements.currency.value || defaults.currency;
}

function formatMoney(value, decimals = 0) {
  const currency = getCurrency();
  const digits = currency === "JPY" ? 0 : decimals;
  const formatted = new Intl.NumberFormat("en", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number.isFinite(value) ? value : 0);
  return `${formatted} ${currency}`;
}

function setPreviewValue(name, value, fallback = "") {
  document.querySelectorAll(`[data-preview="${name}"]`).forEach((element) => {
    element.textContent = value || fallback;
  });
}

function dateForPreview(value) {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

const smallNumberWords = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen",
];
const tensNumberWords = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function numberToWords(number) {
  if (number < 20) return smallNumberWords[number];
  if (number < 100) {
    const remainder = number % 10;
    return `${tensNumberWords[Math.floor(number / 10)]}${remainder ? ` ${smallNumberWords[remainder]}` : ""}`;
  }
  if (number < 1000) {
    const remainder = number % 100;
    return `${smallNumberWords[Math.floor(number / 100)]} hundred${remainder ? ` ${numberToWords(remainder)}` : ""}`;
  }
  for (const [size, label] of [[1_000_000_000, "billion"], [1_000_000, "million"], [1_000, "thousand"]]) {
    if (number >= size) {
      const quotient = Math.floor(number / size);
      const remainder = number % size;
      return `${numberToWords(quotient)} ${label}${remainder ? ` ${numberToWords(remainder)}` : ""}`;
    }
  }
  return "";
}

function updatePreview() {
  const data = new FormData(form);
  for (const [name, value] of data.entries()) {
    if (name !== "taxRate" && name !== "amountWords") setPreviewValue(name, String(value).trim());
  }
  document.querySelector(".business-vat").hidden = !form.elements.businessVat.value.trim();

  const documentTitle = String(data.get("documentTitle") || defaults.documentTitle);
  document.querySelector("#editor-heading").textContent = companyProfile
    ? `${companyProfile.name} invoice builder`
    : documentTitle === "QUOTATION" ? "New quotation" : "New tax invoice";
  document.title = `${documentTitle === "QUOTATION" ? "Quotation" : "Tax Invoice"} | ${companyProfile?.name || "Hokusei"} Invoice Studio`;
  setPreviewValue("date", dateForPreview(String(data.get("date") || "")));

  const rows = [...itemsContainer.querySelectorAll(".line-row")];
  document.querySelector(".invoice-company-details > b").hidden = !form.elements.businessRegistration.value.trim();
  const hasBankInformation = [
    form.elements.bankName.value,
    form.elements.accountNumber.value,
    form.elements.bankBranch.value,
  ].some((value) => value.trim());
  document.querySelector(".payment-info-title").hidden = !hasBankInformation;
  document.querySelector(".bank-information").hidden = !hasBankInformation;
  previewItems.replaceChildren();
  let subtotal = 0;
  rows.forEach((row) => {
    const [referenceInput, descriptionInput, quantityInput, priceInput, unitInput] = row.querySelectorAll("input, textarea, select");
    const quantity = Math.max(0, Number(quantityInput.value) || 0);
    const price = Math.max(0, Number(priceInput.value) || 0);
    const amount = quantity * price;
    subtotal += amount;
    row.querySelector(".line-amount").textContent = formatMoney(amount, 2);

    const previewRow = document.createElement("tr");
    const referenceCell = document.createElement("td");
    const descriptionCell = document.createElement("td");
    const quantityCell = document.createElement("td");
    const priceCell = document.createElement("td");
    const amountCell = document.createElement("td");
    referenceCell.textContent = referenceInput.value.trim();
    descriptionCell.textContent = descriptionInput.value.trim();
    quantityCell.textContent = new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(quantity);
    priceCell.textContent = `${formatMoney(price, 2)}${unitInput.value.trim() ? `/${unitInput.value.trim().replace(/^\//, "")}` : ""}`;
    amountCell.textContent = formatMoney(amount, 2);
    previewRow.append(referenceCell, descriptionCell, quantityCell, priceCell, amountCell);
    previewItems.append(previewRow);
  });

  for (let index = rows.length; index < 6; index += 1) {
    const emptyRow = document.createElement("tr");
    for (let cell = 0; cell < 5; cell += 1) emptyRow.append(document.createElement("td"));
    previewItems.append(emptyRow);
  }

  const taxRate = Math.min(100, Math.max(0, Number(data.get("taxRate")) || 0));
  const tax = subtotal * taxRate / 100;
  const total = subtotal + tax;
  const totalCents = Math.round(total * 100);
  const wholeAmount = Math.floor(totalCents / 100);
  const cents = totalCents % 100;
  const words = numberToWords(wholeAmount);
  const amountWords = `${words ? words[0].toUpperCase() + words.slice(1) : "Zero"}${cents ? ` and ${cents}/100` : ""}`;
  form.elements.amountWords.value = amountWords;
  setPreviewValue("amountWords", amountWords);
  setPreviewValue("subtotal", formatMoney(subtotal));
  setPreviewValue("tax", formatMoney(tax));
  setPreviewValue("tax-label", `${new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(taxRate)}%`);
  setPreviewValue("total", formatMoney(total));

  window.clearTimeout(updatePreview.saveTimeout);
  saveStatus.textContent = "Saving…";
  updatePreview.saveTimeout = window.setTimeout(saveDraft, 200);
}

function saveDraft() {
  const draft = {
    fields: Object.fromEntries(new FormData(form).entries()),
    items: [...itemsContainer.querySelectorAll(".line-row")].map((row) => {
      const [ref, description, quantity, price, unit] = row.querySelectorAll("input, textarea, select");
      return {
        ref: ref.value,
        description: description.value,
        quantity: quantity.value,
        price: price.value,
        unit: unit.value,
      };
    }),
  };
  try {
    localStorage.setItem(storageKey, JSON.stringify(draft));
    saveStatus.textContent = "All changes saved";
  } catch (error) {
    saveStatus.textContent = "Could not save in this browser";
    console.error("Unable to save quotation draft.", error);
  }
}

function saveDraftNow() {
  window.clearTimeout(updatePreview.saveTimeout);
  saveDraft();
}

function sendEmail(email) {
  saveDraftNow();
  const documentTitle = form.elements.documentTitle.value;
  const invoiceNumber = form.elements.number.value.trim();
  const total = document.querySelector('[data-preview="total"]').textContent;
  const subject = `${documentTitle} ${invoiceNumber}`.trim();
  const body = [
    `Hello ${form.elements.clientName.value.trim() || "there"},`,
    "",
    `Please find the ${documentTitle.toLowerCase()} details below.`,
    `Document number: ${invoiceNumber}`,
    `Total: ${total}`,
    "",
    "Regards,",
    form.elements.businessName.value.trim(),
  ].join("\n");

  const composeUrl = new URL("https://mail.google.com/mail/");
  composeUrl.searchParams.set("view", "cm");
  composeUrl.searchParams.set("fs", "1");
  composeUrl.searchParams.set("to", email);
  composeUrl.searchParams.set("su", subject);
  composeUrl.searchParams.set("body", body);

  const composeWindow = window.open(composeUrl, "_blank");
  if (!composeWindow) {
    setClientStatus("Gmail was blocked. Allow pop-ups for this page and try again.", true);
    return false;
  }
  composeWindow.opener = null;
  setClientStatus("Gmail opened. Save as PDF and attach the file before sending.");
  return true;
}

function updateEmailRecipientInput() {
  const useOtherRecipient = otherRecipientOption.checked;
  otherRecipientEmail.disabled = !useOtherRecipient;
  otherRecipientEmail.required = useOtherRecipient;
}

function openEmailRecipientDialog() {
  const billToEmail = form.elements.clientEmail.value.trim();
  billToRecipientOption.disabled = !billToEmail;
  billToRecipientAddress.textContent = billToEmail || "No Bill To email entered";
  billToRecipientOption.checked = Boolean(billToEmail);
  otherRecipientOption.checked = !billToEmail;
  otherRecipientEmail.value = "";
  updateEmailRecipientInput();
  emailRecipientDialog.showModal();
}

function readSavedClients() {
  try {
    const clients = JSON.parse(localStorage.getItem(clientsStorageKey) || "[]");
    if (!Array.isArray(clients)) throw new TypeError("Saved clients must be a list.");
    return clients.filter((client) =>
      client &&
      typeof client.id === "string" &&
      typeof client.name === "string" &&
      typeof client.address === "string"
    );
  } catch (error) {
    console.error("Unable to read saved clients.", error);
    setClientStatus("Could not load saved clients from this browser.", true);
    return [];
  }
}

function initializeSavedClients() {
  try {
    if (localStorage.getItem(seededClientsStorageKey) === "true") return;

    const clients = JSON.parse(localStorage.getItem(clientsStorageKey) || "[]");
    if (!Array.isArray(clients)) throw new TypeError("Saved clients must be a list.");

    const savedNames = new Set(
      clients
        .filter((client) =>
          client &&
          typeof client.id === "string" &&
          typeof client.name === "string" &&
          typeof client.address === "string"
        )
        .map((client) => client.name.toLocaleLowerCase())
    );
    const newClients = defaultClients
      .filter((client) => !savedNames.has(client.name.toLocaleLowerCase()))
      .map((client) => ({
        ...client,
        email: "",
        vat: client.vat || "",
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      }));

    localStorage.setItem(clientsStorageKey, JSON.stringify([...clients, ...newClients]));
    localStorage.setItem(seededClientsStorageKey, "true");
  } catch (error) {
    console.error("Unable to initialize saved clients.", error);
    setClientStatus("Could not add the starter clients in this browser.", true);
  }
}

function setClientStatus(message, isError = false) {
  clientStatus.textContent = message;
  clientStatus.classList.toggle("error", isError);
}

function renderSavedClients(selectedId = "") {
  const clients = readSavedClients();
  savedClientSelect.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = clients.length ? "Select a saved client…" : "No saved clients yet";
  savedClientSelect.append(placeholder);

  clients.forEach((client) => {
    const option = document.createElement("option");
    option.value = client.id;
    option.textContent = client.name;
    savedClientSelect.append(option);
  });
  savedClientSelect.value = selectedId;
  removeClientButton.disabled = !savedClientSelect.value;
}

function saveCurrentClient() {
  const name = form.elements.clientName.value.trim();
  if (!name) {
    setClientStatus("Enter a client or company name before saving.", true);
    form.elements.clientName.focus();
    return;
  }

  const client = {
    name,
    email: form.elements.clientEmail.value.trim(),
    address: form.elements.clientAddress.value.trim(),
    phone: form.elements.clientPhone.value.trim(),
    vat: form.elements.clientVat.value.trim(),
  };
  const clients = readSavedClients();
  const existing = clients.find((saved) => saved.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (existing) {
    Object.assign(existing, client);
  } else {
    client.id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    clients.push(client);
  }

  try {
    localStorage.setItem(clientsStorageKey, JSON.stringify(clients));
    const selected = existing ? existing.id : clients.at(-1).id;
    renderSavedClients(selected);
    setClientStatus(`Saved “${name}” for next time.`);
  } catch (error) {
    console.error("Unable to save client.", error);
    setClientStatus("Could not save this client in the browser.", true);
  }
}

function loadSelectedClient() {
  const client = readSavedClients().find((saved) => saved.id === savedClientSelect.value);
  removeClientButton.disabled = !client;
  if (!client) return;
  form.elements.clientName.value = client.name;
  form.elements.clientEmail.value = client.email || "";
  form.elements.clientAddress.value = client.address;
  form.elements.clientPhone.value = client.phone || "";
  form.elements.clientVat.value = client.vat || "";
  setClientStatus(`Loaded “${client.name}”.`);
  updatePreview();
}

function removeSelectedClient() {
  const selectedId = savedClientSelect.value;
  if (!selectedId) return;
  const clients = readSavedClients();
  const client = clients.find((saved) => saved.id === selectedId);
  if (!client || !window.confirm(`Remove “${client.name}” from saved clients?`)) return;

  try {
    localStorage.setItem(clientsStorageKey, JSON.stringify(clients.filter((saved) => saved.id !== selectedId)));
    renderSavedClients();
    setClientStatus(`Removed “${client.name}”. The current quotation details are unchanged.`);
  } catch (error) {
    console.error("Unable to remove saved client.", error);
    setClientStatus("Could not remove this client from the browser.", true);
  }
}

function restoreDraft() {
  let draft;
  try {
    draft = JSON.parse(localStorage.getItem(storageKey) || "null");
  } catch (error) {
    console.error("Unable to read saved quotation draft.", error);
    return false;
  }
  if (!draft || typeof draft !== "object") return false;

  if (draft.fields && typeof draft.fields === "object") {
    for (const [name, value] of Object.entries(draft.fields)) {
      const field = form.elements.namedItem(name);
      if (field && typeof value === "string") field.value = value;
    }
  }
  if (!form.elements.accountNumber.value.trim()) {
    form.elements.accountNumber.value = defaults.accountNumber;
  }
  if (Array.isArray(draft.items) && draft.items.length) {
    itemsContainer.replaceChildren();
    draft.items.forEach(makeLineItem);
  }
  return true;
}

function startOver() {
  if (!window.confirm("Start a new quotation? This will clear the current draft from this browser.")) return;
  window.clearTimeout(updatePreview.saveTimeout);
  localStorage.removeItem(storageKey);
  form.reset();
  form.elements.number.value = defaults.number;
  form.elements.documentTitle.value = defaults.documentTitle;
  form.elements.currency.value = defaults.currency;
  form.elements.taxRate.value = defaults.taxRate;
  form.elements.accountNumber.value = defaults.accountNumber;
  applyCompanyProfile();
  const today = new Date();
  form.elements.date.value = "2026-12-06";
  itemsContainer.replaceChildren();
  makeLineItem(defaultLineItem);
  updatePreview();
}

function initializeDates() {
  form.elements.date.value = "2026-12-06";
}

function applyCompanyProfile() {
  if (!companyProfile) return;

  document.body.dataset.company = companyId;
  document.title = `${companyProfile.name} Invoice Studio`;
  document.querySelector("#editor-heading").textContent = `${companyProfile.name} invoice builder`;
  const brandName = document.querySelector("#brand-name");
  brandName.textContent = companyProfile.name;
  brandName.hidden = Boolean(companyProfile.logo);
  const brandMark = document.querySelector(".brand-mark");
  if (companyProfile.logo) brandMark.src = companyProfile.logo;
  brandMark.alt = companyProfile.name;
  brandMark.hidden = !companyProfile.logo;
  const invoiceLogo = document.querySelector(".invoice-logo-frame img");
  if (companyProfile.logo) invoiceLogo.src = companyProfile.logo;
  invoiceLogo.alt = companyProfile.name;
  invoiceLogo.hidden = !companyProfile.logo;
  const invoiceWordmark = document.querySelector("#invoice-wordmark");
  invoiceWordmark.textContent = companyProfile.name;
  invoiceWordmark.hidden = Boolean(companyProfile.logo);

  form.elements.businessName.value = companyProfile.name;
  form.elements.businessEmail.value = companyProfile.email;
  form.elements.businessAddress.value = companyProfile.address;
  form.elements.businessPhone.value = companyProfile.phone;
  form.elements.businessRegistration.value = companyProfile.registration;
  form.elements.businessVat.value = companyProfile.vat;
  form.elements.bankName.value = companyProfile.bankName;
  form.elements.accountNumber.value = companyProfile.accountNumber;
  form.elements.bankBranch.value = companyProfile.bankBranch;

  if (companyProfile.itemCategories) {
    const itemsSection = document.querySelector(".items-section");
    itemsSection.querySelector("h2").textContent = "Rice products";
    itemsSection.querySelector(".section-heading p").textContent =
      "Choose a rice type, enter the quantity in kilograms and set the price per kilogram.";
    const itemHeaders = itemsSection.querySelectorAll(".item-header span");
    itemHeaders[1].textContent = "RICE TYPE";
    itemHeaders[2].textContent = "QTY (KG)";
    itemHeaders[3].textContent = "PRICE / KG";
    const invoiceHeaders = document.querySelectorAll(".invoice-items th");
    invoiceHeaders[1].textContent = "Rice Type";
    invoiceHeaders[2].textContent = "Qty (Kg)";
    invoiceHeaders[3].textContent = "Price / Kg";
    document.querySelector("#add-item-button").childNodes[1].textContent = " Add a rice type";
  }
}

const defaultLineItem = companyProfile?.itemCategories
  ? {
    ref: "1",
    description: "",
    quantity: "1",
    price: "",
    unit: companyProfile.unit,
  }
  : {
    ref: "1",
    description: "10 Ton Crane working charges\nincluding transport charges,\non 06/12/2026. (For 6 Hours)",
    quantity: "1",
    price: "60000",
    unit: "Day",
  };

document.querySelector("#add-item-button").addEventListener("click", () => {
  makeLineItem();
  updatePreview();
});
document.querySelector("#print-button").addEventListener("click", () => window.print());
document.querySelector("#preview-print-button").addEventListener("click", () => window.print());
document.querySelector("#clear-button").addEventListener("click", startOver);
document.querySelector("#save-button").addEventListener("click", saveDraftNow);
document.querySelector("#email-button").addEventListener("click", openEmailRecipientDialog);
document.querySelector("#cancel-email-button").addEventListener("click", () => emailRecipientDialog.close());
emailRecipientForm.addEventListener("change", updateEmailRecipientInput);
emailRecipientForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const billToEmailInput = form.elements.clientEmail;
  const emailInput = otherRecipientOption.checked ? otherRecipientEmail : billToEmailInput;
  const email = emailInput.value.trim();
  if (!email) {
    setClientStatus("Enter an email address before continuing.", true);
    return;
  }
  if (!emailInput.checkValidity()) {
    setClientStatus("Enter a valid recipient email address before continuing.", true);
    emailInput.reportValidity();
    emailInput.focus();
    return;
  }
  if (!sendEmail(email)) return;
  emailRecipientDialog.close();
});
document.querySelector("#save-client-button").addEventListener("click", saveCurrentClient);
savedClientSelect.addEventListener("change", loadSelectedClient);
removeClientButton.addEventListener("click", removeSelectedClient);
form.addEventListener("input", updatePreview);
form.addEventListener("change", updatePreview);

initializeDates();
form.elements.number.value = defaults.number;
form.elements.documentTitle.value = defaults.documentTitle;
form.elements.currency.value = defaults.currency;
form.elements.taxRate.value = defaults.taxRate;
form.elements.accountNumber.value = defaults.accountNumber;
applyCompanyProfile();
makeLineItem(defaultLineItem);
restoreDraft();
initializeSavedClients();
renderSavedClients();
updatePreview();
