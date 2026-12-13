// How saved documents are shown, shared by the home and history pages.
function documentUrl(item, { view = false } = {}) {
  return `quotation.html?company=${encodeURIComponent(item.company)}&doc=${item.id}${view ? "&view=1" : ""}`;
}

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));
}

function formatTotal(item) {
  const total = new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(Number(item.total));
  return `${item.currency} ${total}`;
}

function typeBadge(type) {
  const badge = document.createElement("span");
  badge.className = type === "QUOTATION" ? "badge badge-quotation" : "badge";
  badge.textContent = type === "QUOTATION" ? "Quotation" : "Tax invoice";
  return badge;
}
