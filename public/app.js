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

const saveButton = document.querySelector("#save-button");
const duplicateButton = document.querySelector("#duplicate-button");
const params = new URLSearchParams(window.location.search);
const companyId = params.get("company") || "hokusei";
const billerUrl = `/api/billers/${encodeURIComponent(companyId)}`;
let companyProfile = null;
// Set when an already saved document is being edited.
let documentId = params.get("doc");
// A saved document opened just to be read or printed.
const viewing = Boolean(documentId) && params.has("view");
if (viewing) {
  document.body.classList.add("view-mode");
  for (const id of ["clear-button", "duplicate-button", "save-button"]) {
    document.querySelector(`#${id}`).classList.add("view-hidden");
  }
  const editLink = document.querySelector("#edit-link");
  editLink.href = `quotation.html?company=${encodeURIComponent(companyId)}&doc=${encodeURIComponent(documentId)}`;
  editLink.hidden = false;
}
let savedClients = [];
let ready = false;
let dirty = false;
let draftTimeout;
let draftPending = false;
// Draft writes run one after another so a slow one cannot overwrite a newer one.
let draftQueue = Promise.resolve();

const defaults = {
  currency: "LKR",
  taxRate: "18",
  number: "26JUN_BENJ_026",
  documentTitle: "TAX INVOICE",
};

function makeLineItem(item = {}) {
  const row = document.createElement("div");
  row.className = "line-row";

  const reference = document.createElement("input");
  reference.type = "text";
  reference.placeholder = "1";
  reference.setAttribute("aria-label", "Item reference");
  reference.value = item.ref ?? "";

  const description = companyProfile.itemCategories.length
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
  // An old quotation may use a category that has since been removed.
  if (description instanceof HTMLSelectElement && item.description &&
      !companyProfile.itemCategories.includes(item.description)) {
    description.append(new Option(item.description, item.description));
  }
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
    markChanged();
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
  // Lets a business layout leave out labels that have nothing after them.
  for (const [field, selector] of [["clientVat", ".party-vat:not(.business-vat)"], ["vendorCode", ".invoice-date-row > div:first-child"]]) {
    document.querySelector(selector).classList.toggle("is-empty", !form.elements[field].value.trim());
  }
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

}

function setSaveStatus(message, isError = false) {
  saveStatus.textContent = message;
  saveStatus.classList.toggle("error", isError);
}

function collectContent() {
  return {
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
}

// New documents are autosaved as a draft. Saved documents change only when Save is pressed.
function markChanged() {
  if (!ready) return;
  dirty = true;
  if (documentId) {
    setSaveStatus("Unsaved changes");
    return;
  }
  setSaveStatus("Saving draft…");
  draftPending = true;
  window.clearTimeout(draftTimeout);
  draftTimeout = window.setTimeout(saveDraft, 600);
}

function saveDraft({ keepalive = false } = {}) {
  window.clearTimeout(draftTimeout);
  if (!draftPending || documentId) return draftQueue;
  draftPending = false;
  const body = collectContent();
  const send = async () => {
    try {
      await api(`${billerUrl}/draft`, { method: "PUT", body, keepalive });
      if (!draftPending && !documentId) setSaveStatus("Draft saved");
    } catch (error) {
      draftPending = true;
      console.error("Unable to save the draft.", error);
      setSaveStatus(`Draft not saved: ${error.message}`, true);
    }
  };
  // When the page is closing there is no time to wait for earlier writes.
  if (keepalive) return send();
  draftQueue = draftQueue.then(send);
  return draftQueue;
}

async function saveDocument() {
  saveButton.disabled = true;
  duplicateButton.disabled = true;
  window.clearTimeout(draftTimeout);
  draftPending = false;
  setSaveStatus("Saving…");
  try {
    await draftQueue;
    const body = collectContent();
    // Cleared before the request so that edits made while it runs stay marked.
    dirty = false;
    if (documentId) {
      await api(`/api/documents/${documentId}`, { method: "PUT", body });
    } else {
      const created = await api(`${billerUrl}/documents`, { method: "POST", body });
      documentId = String(created.id);
      window.history.replaceState(null, "", `?company=${encodeURIComponent(companyId)}&doc=${documentId}`);
      duplicateButton.hidden = false;
      await api(`${billerUrl}/draft`, { method: "DELETE" }).catch((error) => console.error("Unable to clear the draft.", error));
    }
    setSaveStatus(dirty ? "Unsaved changes" : "Saved to history");
  } catch (error) {
    console.error("Unable to save the document.", error);
    dirty = true;
    if (!documentId) {
      draftPending = true;
      saveDraft();
    }
    setSaveStatus(error.message, true);
    window.alert(`Not saved. ${error.message}`);
  } finally {
    saveButton.disabled = false;
    duplicateButton.disabled = false;
  }
}

// Turns the open document into a new, unsaved one with the next number.
async function duplicateDocument() {
  try {
    const { number } = await api(`${billerUrl}/next-number`);
    documentId = null;
    duplicateButton.hidden = true;
    window.history.replaceState(null, "", `?company=${encodeURIComponent(companyId)}`);
    if (number) form.elements.number.value = number;
    form.elements.date.value = today();
    updatePreview();
    markChanged();
  } catch (error) {
    setSaveStatus(error.message, true);
  }
}

function sendEmail(email) {
  saveDraft();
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

function setClientStatus(message, isError = false) {
  clientStatus.textContent = message;
  clientStatus.classList.toggle("error", isError);
}

function renderSavedClients(selectedId = "") {
  savedClientSelect.replaceChildren(
    new Option(savedClients.length ? "Select a saved client…" : "No saved clients yet", ""),
    ...savedClients.map((client) => new Option(client.name, client.id)),
  );
  savedClientSelect.value = selectedId;
  removeClientButton.disabled = !savedClientSelect.value;
}

async function loadClients(selectedId) {
  savedClients = await api(`${billerUrl}/clients`);
  renderSavedClients(selectedId);
}

async function saveCurrentClient() {
  const name = form.elements.clientName.value.trim();
  if (!name) {
    setClientStatus("Enter a client or company name before saving.", true);
    form.elements.clientName.focus();
    return;
  }
  try {
    const saved = await api(`${billerUrl}/clients`, {
      method: "POST",
      body: {
        name,
        email: form.elements.clientEmail.value.trim(),
        address: form.elements.clientAddress.value.trim(),
        phone: form.elements.clientPhone.value.trim(),
        vat: form.elements.clientVat.value.trim(),
      },
    });
    await loadClients(String(saved.id));
    setClientStatus(`Saved “${name}” for next time.`);
  } catch (error) {
    console.error("Unable to save client.", error);
    setClientStatus(error.message, true);
  }
}

function loadSelectedClient() {
  const client = savedClients.find((saved) => String(saved.id) === savedClientSelect.value);
  removeClientButton.disabled = !client;
  if (!client) return;
  form.elements.clientName.value = client.name;
  form.elements.clientEmail.value = client.email;
  form.elements.clientAddress.value = client.address;
  form.elements.clientPhone.value = client.phone;
  form.elements.clientVat.value = client.vat;
  setClientStatus(`Loaded “${client.name}”.`);
  markChanged();
  updatePreview();
}

async function removeSelectedClient() {
  const client = savedClients.find((saved) => String(saved.id) === savedClientSelect.value);
  if (!client || !window.confirm(`Remove “${client.name}” from saved clients?`)) return;
  try {
    await api(`${billerUrl}/clients/${client.id}`, { method: "DELETE" });
    await loadClients();
    setClientStatus(`Removed “${client.name}”. The current quotation details are unchanged.`);
  } catch (error) {
    console.error("Unable to remove saved client.", error);
    setClientStatus(error.message, true);
  }
}

function restoreContent(content) {
  for (const [name, value] of Object.entries(content.fields)) {
    const field = form.elements.namedItem(name);
    if (field) field.value = value;
  }
  if (content.items.length) {
    itemsContainer.replaceChildren();
    content.items.forEach(makeLineItem);
  }
}

async function startOver() {
  const message = !documentId
    ? "Start a new quotation? This will clear the current draft."
    : dirty && "Start a new quotation? Unsaved changes to this one will be lost.";
  if (message && !window.confirm(message)) return;
  window.clearTimeout(draftTimeout);
  draftPending = false;
  try {
    await draftQueue;
    if (!documentId) await api(`${billerUrl}/draft`, { method: "DELETE" });
    dirty = false;
    window.location.assign(`quotation.html?company=${encodeURIComponent(companyId)}`);
  } catch (error) {
    setSaveStatus(error.message, true);
  }
}

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function applyCompanyProfile() {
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

  if (companyProfile.itemCategories.length) {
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

function defaultLineItem() {
  return companyProfile.itemCategories.length
    ? { ref: "1", description: "", quantity: "1", price: "", unit: companyProfile.unit }
    : {
      ref: "1",
      description: "10 Ton Crane working charges\nincluding transport charges,\non 06/12/2026. (For 6 Hours)",
      quantity: "1",
      price: "60000",
      unit: "Day",
    };
}

document.querySelector("#add-item-button").addEventListener("click", () => {
  makeLineItem();
  markChanged();
  updatePreview();
});
document.querySelector("#print-button").addEventListener("click", () => window.print());
document.querySelector("#preview-print-button").addEventListener("click", () => window.print());
document.querySelector("#clear-button").addEventListener("click", startOver);
document.querySelector("#save-button").addEventListener("click", saveDocument);
duplicateButton.addEventListener("click", duplicateDocument);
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
// The saved-client picker is not part of the quotation itself.
function onFormEdit(event) {
  if (event.target !== savedClientSelect) markChanged();
  updatePreview();
}
form.addEventListener("input", onFormEdit);
form.addEventListener("change", onFormEdit);
form.addEventListener("submit", (event) => event.preventDefault());

window.addEventListener("pagehide", () => saveDraft({ keepalive: true }));
window.addEventListener("beforeunload", (event) => {
  if (dirty && documentId) event.preventDefault();
});

async function initialize() {
  form.inert = true;
  saveButton.disabled = true;
  setSaveStatus("Loading…");
  try {
    companyProfile = await api(billerUrl);
    const [content, next] = await Promise.all([
      api(documentId ? `/api/documents/${encodeURIComponent(documentId)}` : `${billerUrl}/draft`),
      api(`${billerUrl}/next-number`),
      loadClients(),
    ]);
    if (documentId && content.company !== companyId) throw new Error("This document belongs to another business.");

    form.elements.date.value = today();
    form.elements.number.value = next.number || defaults.number;
    form.elements.documentTitle.value = defaults.documentTitle;
    form.elements.currency.value = defaults.currency;
    form.elements.taxRate.value = defaults.taxRate;
    applyCompanyProfile();
    makeLineItem(defaultLineItem());
    if (content) restoreContent(content);
    duplicateButton.hidden = !documentId;
    updatePreview();
    ready = true;
    form.inert = false;
    saveButton.disabled = false;
    setSaveStatus(viewing ? "Viewing saved document" : documentId ? "Saved to history" : content ? "Draft restored" : "New draft");
  } catch (error) {
    console.error("Unable to open the invoice builder.", error);
    if (error.status === 401) window.location.assign("login.html");
    else setSaveStatus(error.message, true);
  }
}

initialize();
