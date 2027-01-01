import {
  api,
  escapeHTML,
  responseData,
  showNotice,
  clearNotice,
} from "./api.js";

export function mountReturnItems(root) {
  root.innerHTML = `
    <div class="page-heading"><div><p class="eyebrow">Receiving &amp; reconciliation</p><h1>Returned items</h1><p>Compare expected quantities with the condition of each received item.</p></div></div>
    <div class="stat-row" id="return-item-stats"><div class="stat-card"><div><div class="stat-label">Items on document</div><div class="stat-value">—</div></div><div class="stat-mark">⇄</div></div><div class="stat-card"><div><div class="stat-label">Expected units</div><div class="stat-value">—</div></div><div class="stat-mark">↗</div></div><div class="stat-card"><div><div class="stat-label">Units received</div><div class="stat-value">—</div></div><div class="stat-mark">✓</div></div></div>
    <div id="return-item-notice"></div>
    <section class="card form-card" id="return-item-form-card" hidden></section>
    <section class="card">
      <div class="card-header">
        <div>
          <div class="card-title">Document contents</div>
            <div class="card-subtitle" id="return-item-count">Choose a return document to view its items.</div>
        </div>
        <div class="card-tools">
          <select class="filter-select document-select" id="return-document-select" aria-label="Select a return document">
            <option value="">Loading documents…</option>
          </select>
          <button class="btn btn-primary btn-small" id="add-return-item" type="button" data-action="new" disabled>
            <span aria-hidden="true">＋</span> Add item
          </button>
        </div>
      </div>
      <div class="table-wrap" id="return-items-table">
        <div class="empty-state">
          <div class="empty-icon">⇄</div>
            <strong>Select a return document</strong><p>Its associated items will appear here.</p>
        </div>
      </div>
      <div class="pagination" id="return-items-pagination" aria-label="Returned items pagination"></div>
    </section>`;

  const notice = root.querySelector("#return-item-notice");
  const formCard = root.querySelector("#return-item-form-card");
  const table = root.querySelector("#return-items-table");
  const documentSelect = root.querySelector("#return-document-select");
  const addButton = root.querySelector("#add-return-item");
  const paginationElement = root.querySelector("#return-items-pagination");
  let page = 1;
  let limit = 10;
  let pagination = { page: 1, limit: 10, total: 0, total_pages: 0 };
  let documents = [];
  let items = [];
  let records = [];
  let editId = null;
  let selectedDocumentId = "";

  async function loadAllPages(path) {
    const firstPage = await api.get(`${path}?page=1&limit=100`);
    const firstRecords = Array.isArray(firstPage?.data) ? firstPage.data : [];
    const totalPages = Number(firstPage?.pagination?.total_pages) || 1;

    if (totalPages <= 1) return firstRecords;

    const remainingPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, index) =>
        api.get(`${path}?page=${index + 2}&limit=100`),
      ),
    );

    return firstRecords.concat(
      ...remainingPages.map((payload) =>
        Array.isArray(payload?.data) ? payload.data : [],
      ),
    );
  }

  function selectedDocument() {
    return documents.find((doc) => doc.id === selectedDocumentId);
  }

  function updateStats() {
    const values = root.querySelectorAll("#return-item-stats .stat-value");
    values[0].textContent = records.length;
    values[1].textContent = records
      .reduce((sum, item) => sum + (Number(item.expected_qty) || 0), 0)
      .toLocaleString();
    values[2].textContent = records
      .reduce(
        (sum, item) =>
          sum + (Number(item.good_qty) || 0) + (Number(item.damaged_qty) || 0),
        0,
      )
      .toLocaleString();
  }

  function renderRows() {
    root.querySelector("#return-item-count").textContent = selectedDocument()
      ? `${records.length} ${records.length === 1 ? "item" : "items"} on ${selectedDocument().document_number}`
      : `Showing ${pagination.total ? (page - 1) * limit + 1 : 0}–${Math.min(page * limit, pagination.total)} of ${pagination.total} returned items`;

    addButton.disabled = !selectedDocumentId;

    if (!records.length) {
      table.innerHTML = `<div class="empty-state"><div class="empty-icon">⇄</div><strong>${selectedDocumentId ? "No items on this document yet" : "No returned items yet"}</strong><p>${selectedDocumentId ? "Add an inventory item to begin reconciliation." : "Select a return document and add an item to get started."}</p></div>`;
      updateStats();
      return;
    }

    table.innerHTML = `<table class="data-table"><thead><tr><th>Item</th><th>SKU / brand</th>${selectedDocumentId ? "" : "<th>Returned from</th>"}<th>Expected</th><th>Good</th><th>Damaged</th><th>Total received</th><th><span class="sr-only" hidden>Actions</span></th></tr></thead><tbody>${records.map((item) => `<tr><td><div class="item-details"><span class="primary-cell">${escapeHTML(item.name || "Inventory item")}</span><span class="secondary-cell">${escapeHTML([item.model, item.variant].filter(Boolean).join(" · ") || "")}</span></div></td><td><div class="item-details"><span><span class="sku-tag">${escapeHTML(item.sku || item.item_id || "—")}</span></span><span class="secondary-cell">${escapeHTML(item.brand || "")}</span></div></td>${selectedDocumentId ? "" : `<td>${escapeHTML(item.returned_from || "—")}</td>`}<td class="primary-cell">${escapeHTML(item.expected_qty ?? "—")}</td><td>${item.good_qty == null ? "—" : escapeHTML(item.good_qty)}</td><td>${item.damaged_qty == null ? "—" : escapeHTML(item.damaged_qty)}</td><td class="primary-cell">${escapeHTML(item.total_qty ?? (Number(item.good_qty) || 0) + (Number(item.damaged_qty) || 0))}</td><td><div class="table-actions"><button class="btn btn-secondary btn-small" type="button" data-action="edit" data-id="${escapeHTML(item.id)}">Quantities</button><button class="btn btn-danger btn-small" type="button" data-action="delete" data-id="${escapeHTML(item.id)}">Delete</button></div></td></tr>`).join("")}</tbody></table>`;
    updateStats();
  }

  async function loadReturnItems() {
    table.innerHTML =
      '<div class="loading-state"><span class="spinner"></span>Loading return items…</div>';
    try {
      const endpoint = selectedDocumentId
        ? `/return-items/return-documents/${encodeURIComponent(selectedDocumentId)}`
        : `/return-items?page=${page}&limit=${limit}`;

      const payload = await api.get(endpoint);
      records = Array.isArray(payload?.data) ? payload.data : [];

      if (!selectedDocumentId) {
        pagination = payload?.pagination ?? {
          page,
          limit,
          total: records.length,
          total_pages: records.length ? 1 : 0,
        };
        if (page > Math.max(pagination.total_pages, 1)) {
          page = Math.max(pagination.total_pages, 1);
          await loadReturnItems();
          return;
        }
        renderPagination();
        paginationElement.hidden = false;
      } else {
        paginationElement.hidden = true;
      }

      clearNotice(notice);
      renderRows();
    } catch (error) {
      records = [];
      table.innerHTML = `<div class="error-state">${escapeHTML(error.message)}<br><button class="btn btn-secondary btn-small" type="button" data-action="refresh">Try again</button></div>`;
      showNotice(notice, error.message);
      updateStats();
    }
  }

  async function loadReferences() {
    const previousDocId = selectedDocumentId;
    documentSelect.innerHTML = '<option value="">Loading documents…</option>';
    try {
      const [allDocuments, allItems] = await Promise.all([
        loadAllPages("/return-documents"),
        loadAllPages("/items"),
      ]);
      documents = allDocuments;
      items = allItems;
      documentSelect.innerHTML = documents.length
        ? `<option value="">All return documents</option>
          ${documents.map((doc) => `<option value="${escapeHTML(doc.id)}">${escapeHTML(doc.document_number)} — ${escapeHTML(doc.returned_from)}</option>`).join("")}`
        : '<option value="">No return documents available</option>';

      if (!documents.length) {
        selectedDocumentId = "";
        records = [];
        showNotice(
          notice,
          "Create a return document before adding return items.",
          "success",
        );
      } else {
        clearNotice(notice);
        const hashId = window.location.hash.startsWith("#return-items/")
          ? window.location.hash.split("/")[1]
          : "";
        const targetId =
          hashId && documents.some((doc) => doc.id === hashId)
            ? hashId
            : previousDocId && documents.some((doc) => doc.id === previousDocId)
              ? previousDocId
              : "";

        selectedDocumentId = targetId;
        documentSelect.value = targetId;

        if (targetId) {
          await loadReturnItems();
        } else {
          page = 1;
          await loadReturnItems();
        }
      }
      renderRows();
    } catch (error) {
      documentSelect.innerHTML =
        '<option value="">Could not load documents</option>';
      showNotice(notice, error.message);
      table.innerHTML = `<div class="error-state">${escapeHTML(error.message)}<br><button class="btn btn-secondary btn-small" type="button" data-action="refresh">Try again</button></div>`;
    }
  }

  function openForm(item = null) {
    editId = item?.id ?? null;
    const isEditing = Boolean(editId);
    const itemOptions = items
      .map(
        (record) =>
          `<option value="${escapeHTML(record.id)}" ${item?.item_id === record.id ? "selected" : ""}>${escapeHTML(record.name)} · ${escapeHTML(record.sku)}</option>`,
      )
      .join("");
    formCard.hidden = false;
    formCard.innerHTML = `<div class="card-header"><div><div class="card-title">${isEditing ? "Update received quantities" : "Add item to return"}</div><div class="card-subtitle">${isEditing ? "Leave good or damaged blank to clear its value." : `Adding to ${escapeHTML(selectedDocument()?.document_number || "selected document")}.`}</div></div></div><form id="return-item-form"><div class="form-grid">${isEditing ? "" : `<div class="field field-wide"><label for="return-item-id">Inventory item *</label><select class="field-control" id="return-item-id" name="item_id" required><option value="">Choose an inventory item…</option>${itemOptions}</select></div>`}<div class="field"><label for="expected-qty">Expected quantity *</label><input class="field-control" id="expected-qty" name="expected_qty" type="number" min="1" step="1" required value="${escapeHTML(item?.expected_qty ?? "1")}" /></div><div class="field"><label for="good-qty">Good quantity <span class="muted-copy">(optional)</span></label><input class="field-control" id="good-qty" name="good_qty" type="number" min="0" step="1" value="${escapeHTML(item?.good_qty ?? "")}" placeholder="Not recorded" /></div><div class="field"><label for="damaged-qty">Damaged quantity <span class="muted-copy">(optional)</span></label><input class="field-control" id="damaged-qty" name="damaged_qty" type="number" min="0" step="1" value="${escapeHTML(item?.damaged_qty ?? "")}" placeholder="Not recorded" /></div></div><div class="form-actions"><span class="form-hint">Blank optional quantities are saved as null.</span><button class="btn btn-secondary" type="button" data-action="cancel">Cancel</button><button class="btn btn-primary" type="submit">${isEditing ? "Save quantities" : "Add to document"}</button></div></form>`;
    formCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderPagination() {
    const totalPages = pagination.total_pages;
    paginationElement.innerHTML = `<label class="pagination-size">Rows per page<select class="filter-select" data-action="page-size" aria-label="Rows per page"><option value="10" ${limit === 10 ? "selected" : ""}>10</option><option value="25" ${limit === 25 ? "selected" : ""}>25</option><option value="50" ${limit === 50 ? "selected" : ""}>50</option><option value="100" ${limit === 100 ? "selected" : ""}>100</option></select></label><span class="pagination-summary">Page ${pagination.total ? page : 0} of ${totalPages}</span><div class="pagination-actions"><button class="btn btn-secondary btn-small" type="button" data-action="previous-page" ${page <= 1 ? "disabled" : ""}>Previous</button><button class="btn btn-secondary btn-small" type="button" data-action="next-page" ${page >= totalPages ? "disabled" : ""}>Next</button></div>`;
  }

  root.addEventListener("change", async (event) => {
    if (event.target === documentSelect) {
      page = 1;
      selectedDocumentId = documentSelect.value;
      await loadReturnItems();
    }
  });

  root.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, id } = button.dataset;
    if (button === addButton) openForm();
    if (action === "cancel") {
      formCard.hidden = true;
      editId = null;
    }
    if (action === "refresh") await loadReturnItems();
    if (action === "edit") openForm(records.find((item) => item.id === id));
    if (action === "delete") {
      if (!window.confirm("Remove this item from the return document?")) return;
      try {
        await api.delete(`/return-items/${encodeURIComponent(id)}`);
        await loadReturnItems();
        showNotice(notice, "Return item removed.", "success");
      } catch (error) {
        showNotice(notice, error.message);
      }
    }
    if (action === "previous-page" && page > 1) {
      page -= 1;
      await loadReturnItems();
    }
    if (action === "next-page" && page < pagination.total_pages) {
      page += 1;
      await loadReturnItems();
    }
  });

  root.addEventListener("submit", async (event) => {
    if (event.target.id !== "return-item-form") return;
    event.preventDefault();
    const formData = new FormData(event.target);
    const values = Object.fromEntries(formData.entries());
    const payload = {
      expected_qty: Number(values.expected_qty),
      good_qty: values.good_qty === "" ? null : Number(values.good_qty),
      damaged_qty:
        values.damaged_qty === "" ? null : Number(values.damaged_qty),
    };
    if (!editId) {
      payload.item_id = values.item_id;
      payload.return_document_id = selectedDocumentId;
    }
    const submit = event.target.querySelector('[type="submit"]');
    submit.disabled = true;
    submit.textContent = "Saving…";
    clearNotice(notice);
    try {
      if (editId) {
        // PATCH intentionally includes quantities only; never send either relationship ID.
        await api.patch(`/return-items/${encodeURIComponent(editId)}`, payload);
      } else {
        await api.post("/return-items", payload);
      }
      const wasEditing = Boolean(editId);
      formCard.hidden = true;
      editId = null;
      if (!wasEditing) page = 1;
      await loadReturnItems();
      showNotice(
        notice,
        wasEditing
          ? "Quantities updated."
          : "Item added to the return document.",
        "success",
      );
    } catch (error) {
      submit.disabled = false;
      submit.textContent = editId ? "Save quantities" : "Add to document";
      showNotice(notice, error.message);
    }
  });

  paginationElement.addEventListener("change", async (event) => {
    if (event.target.matches('[data-action="page-size"]')) {
      limit = Number(event.target.value);
      page = 1;
      await loadReturnItems();
    }
  });

  loadReferences();
  return { refresh: loadReferences };
}
