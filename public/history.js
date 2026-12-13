const filters = document.querySelector("#filters");
const rows = document.querySelector("#rows");
const table = document.querySelector("#table");
const empty = document.querySelector("#empty");
const statusLine = document.querySelector("#status");
const moreButton = document.querySelector("#more-button");
let request = 0;
let searchTimeout;

function showError(error) {
  statusLine.textContent = error.message;
  statusLine.classList.add("error");
}

function link(className, text, href) {
  const node = document.createElement("a");
  node.className = className;
  node.textContent = text;
  node.href = href;
  return node;
}

function addRow(item) {
  const row = rows.insertRow();
  const cells = [
    ["Date", formatDate(item.date)],
    ["Number", link("number-link", item.number, documentUrl(item, { view: true }))],
    ["Type", typeBadge(item.type)],
    ["Business", item.companyName],
    ["Client", item.clientName || "—"],
    ["Total", formatTotal(item)],
  ];
  for (const [label, content] of cells) {
    const cell = row.insertCell();
    cell.dataset.label = label;
    cell.append(content);
  }
  const remove = document.createElement("button");
  remove.className = "client-action client-remove";
  remove.type = "button";
  remove.textContent = "Delete";
  remove.addEventListener("click", async () => {
    if (!window.confirm(`Permanently delete ${item.type} ${item.number}?`)) return;
    try {
      await api(`/api/documents/${item.id}`, { method: "DELETE" });
      await load();
    } catch (error) {
      showError(error);
    }
  });
  const actions = document.createElement("div");
  actions.className = "list-actions";
  actions.append(
    link("client-action", "View", documentUrl(item, { view: true })),
    link("client-action", "Edit", documentUrl(item)),
    remove,
  );
  row.insertCell().append(actions);
}

async function load({ append = false } = {}) {
  const current = ++request;
  const query = new URLSearchParams(new FormData(filters));
  query.set("offset", append ? rows.children.length : 0);
  try {
    const documents = await api(`/api/documents?${query}`);
    if (current !== request) return;
    if (!append) rows.replaceChildren();
    documents.forEach(addRow);
    const shown = rows.children.length;
    table.hidden = !shown;
    empty.hidden = Boolean(shown);
    moreButton.hidden = documents.length < 100;
    statusLine.classList.remove("error");
    statusLine.textContent = shown ? `${shown} document${shown === 1 ? "" : "s"}` : "";
  } catch (error) {
    showError(error);
  }
}

filters.addEventListener("submit", (event) => event.preventDefault());
filters.elements.company.addEventListener("change", () => load());
filters.elements.type.addEventListener("change", () => load());
filters.elements.search.addEventListener("input", () => {
  window.clearTimeout(searchTimeout);
  searchTimeout = window.setTimeout(load, 250);
});
moreButton.addEventListener("click", () => load({ append: true }));

api("/api/billers")
  .then((billers) => {
    filters.elements.company.append(...billers.map((biller) => new Option(biller.name, biller.slug)));
    return load();
  })
  .catch(showError);
