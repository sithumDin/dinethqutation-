const grid = document.querySelector("#business-grid");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

api("/api/billers")
  .then((billers) => {
    for (const biller of billers) {
      const card = element("a", "business-card");
      card.href = `quotation.html?company=${encodeURIComponent(biller.slug)}`;
      const logo = element("span", "business-logo");
      if (biller.logo) {
        const image = element("img");
        image.src = biller.logo;
        image.alt = "";
        logo.append(image);
      }
      const copy = element("span", "business-card-copy");
      copy.append(element("strong", "", biller.name), element("span", "", "Invoices and quotations"));
      const arrow = element("span", "business-card-arrow", "→");
      arrow.setAttribute("aria-hidden", "true");
      card.append(logo, copy, arrow);
      grid.append(card);
    }
  })
  .catch((error) => {
    grid.textContent = error.message;
  });

const recent = document.querySelector("#recent-list");

api("/api/documents")
  .then((documents) => {
    if (!documents.length) {
      recent.append(element("p", "recent-empty", "Nothing saved yet. Press “Save to history” on a document to see it here."));
      return;
    }
    for (const item of documents.slice(0, 5)) {
      const row = element("a", "recent-row");
      row.href = documentUrl(item, { view: true });
      const main = element("span", "recent-main");
      main.append(element("strong", "", item.number), element("span", "", `${item.clientName || "No client"} · ${item.companyName}`));
      row.append(main, typeBadge(item.type), element("span", "recent-date", formatDate(item.date)), element("strong", "recent-total", formatTotal(item)));
      recent.append(row);
    }
  })
  .catch((error) => {
    recent.textContent = error.message;
  });
