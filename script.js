const form = document.getElementById("invoiceForm");
const productList = document.getElementById("productList");
const productRowTemplate = document.getElementById("productRowTemplate");
const addProductBtn = document.getElementById("addProductBtn");
const clearFormBtn = document.getElementById("clearFormBtn");
const printBtn = document.getElementById("printBtn");
const logoUpload = document.getElementById("logoUpload");

const fields = {
  companyName: document.getElementById("companyName"),
  paymentStatus: document.getElementById("paymentStatus"),
  clientName: document.getElementById("clientName"),
  clientAddress: document.getElementById("clientAddress"),
  clientCountry: document.getElementById("clientCountry"),
  clientPhone: document.getElementById("clientPhone"),
  clientEmail: document.getElementById("clientEmail"),
  invoiceNumber: document.getElementById("invoiceNumber"),
  invoiceDate: document.getElementById("invoiceDate"),
  taxRate: document.getElementById("taxRate"),
  paymentQr: document.getElementById("paymentQr"),
};

const preview = {
  companyName: document.getElementById("previewCompanyName"),
  status: document.getElementById("previewStatus"),
  clientName: document.getElementById("previewClientName"),
  clientAddress: document.getElementById("previewClientAddress"),
  clientCountry: document.getElementById("previewClientCountry"),
  clientPhone: document.getElementById("previewClientPhone"),
  clientEmail: document.getElementById("previewClientEmail"),
  invoiceNumber: document.getElementById("previewInvoiceNumber"),
  date: document.getElementById("previewDate"),
  products: document.getElementById("previewProducts"),
  subtotal: document.getElementById("previewSubtotal"),
  tax: document.getElementById("previewTax"),
  total: document.getElementById("previewTotal"),
  qrBox: document.getElementById("previewQrBox"),
  logo: document.getElementById("previewLogo"),
  logoFallback: document.getElementById("logoFallback"),
};

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

let invoiceSequence = getStoredSequence();
let logoDataUrl = "";

function getStoredSequence() {
  const year = new Date().getFullYear();
  const stored = Number.parseInt(localStorage.getItem(`invoice-seq-${year}`) || "0", 10);
  return Number.isNaN(stored) ? 0 : stored;
}

function storeSequence(value) {
  const year = new Date().getFullYear();
  localStorage.setItem(`invoice-seq-${year}`, String(value));
}

function generateInvoiceNumber() {
  const year = new Date().getFullYear();
  invoiceSequence += 1;
  storeSequence(invoiceSequence);
  return `INV-${year}-${String(invoiceSequence).padStart(4, "0")}`;
}

function setDefaultDate() {
  fields.invoiceDate.value = new Date().toISOString().split("T")[0];
}

function setAutoValidity(row) {
  const subscription = row.querySelector(".subscription-type").value;
  const validityInput = row.querySelector(".product-validity");

  if (validityInput.dataset.custom === "true" && validityInput.value.trim() !== "") {
    return;
  }

  const validityMap = {
    Monthly: "30 Days",
    Yearly: "1 Year",
    Lifetime: "Lifetime Access",
  };

  validityInput.value = validityMap[subscription];
  validityInput.dataset.custom = "false";
}

function createProductRow(product = {}) {
  const fragment = productRowTemplate.content.cloneNode(true);
  const row = fragment.querySelector(".product-row");
  const nameInput = row.querySelector(".product-name");
  const subscriptionSelect = row.querySelector(".subscription-type");
  const validityInput = row.querySelector(".product-validity");
  const amountInput = row.querySelector(".product-amount");
  const removeBtn = row.querySelector(".remove-product");

  nameInput.value = product.name || "";
  subscriptionSelect.value = product.subscription || "Monthly";
  validityInput.value = product.validity || "";
  amountInput.value = product.amount || "";

  if (!product.validity) {
    setAutoValidity(row);
  } else {
    validityInput.dataset.custom = "true";
  }

  subscriptionSelect.addEventListener("change", () => {
    if (validityInput.dataset.custom !== "true") {
      setAutoValidity(row);
    }
    updateInvoicePreview();
  });

  validityInput.addEventListener("input", () => {
    validityInput.dataset.custom = validityInput.value.trim() ? "true" : "false";
    if (!validityInput.value.trim()) {
      setAutoValidity(row);
    }
    updateInvoicePreview();
  });

  [nameInput, amountInput].forEach((input) => {
    input.addEventListener("input", updateInvoicePreview);
  });

  removeBtn.addEventListener("click", () => {
    row.remove();
    if (!productList.children.length) {
      createProductRow();
    }
    updateInvoicePreview();
  });

  productList.appendChild(fragment);
  updateInvoicePreview();
}

function getProducts() {
  return [...productList.querySelectorAll(".product-row")].map((row) => ({
    name: row.querySelector(".product-name").value.trim(),
    subscription: row.querySelector(".subscription-type").value,
    validity: row.querySelector(".product-validity").value.trim(),
    amount: Number.parseFloat(row.querySelector(".product-amount").value) || 0,
  }));
}

function calculateTotals() {
  const subtotal = getProducts().reduce((sum, product) => sum + product.amount, 0);
  const taxRate = Number.parseFloat(fields.taxRate.value) || 0;
  const taxAmount = subtotal * (taxRate / 100);
  const total = subtotal + taxAmount;
  return { subtotal, taxAmount, total };
}

function renderProductPreview(products) {
  preview.products.innerHTML = "";

  const populatedProducts = products.filter((product) => product.name || product.amount > 0);

  if (!populatedProducts.length) {
    preview.products.innerHTML = `
      <tr class="empty-state">
        <td colspan="4">Add products to populate the invoice table.</td>
      </tr>
    `;
    return;
  }

  populatedProducts.forEach((product) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${escapeHtml(product.name || "Untitled Product")}</td>
      <td>${escapeHtml(product.subscription)}</td>
      <td>${escapeHtml(product.validity || "As selected")}</td>
      <td>${currencyFormatter.format(product.amount)}</td>
    `;
    preview.products.appendChild(row);
  });
}

function updateStatusBadge() {
  const status = fields.paymentStatus.value;
  preview.status.textContent = status;
  preview.status.classList.toggle("paid", status === "Paid");
  preview.status.classList.toggle("unpaid", status !== "Paid");
}

function updateLogoPreview() {
  if (logoDataUrl) {
    preview.logo.src = logoDataUrl;
    preview.logo.style.display = "block";
    preview.logoFallback.style.display = "none";
  } else {
    preview.logo.removeAttribute("src");
    preview.logo.style.display = "none";
    preview.logoFallback.style.display = "block";
    preview.logoFallback.textContent = getInitials(fields.companyName.value || "NL");
  }
}

function updatePaymentQrPreview() {
  const qrValue = fields.paymentQr.value.trim();
  if (qrValue) {
    preview.qrBox.classList.remove("qr-placeholder");
    preview.qrBox.innerHTML = `
      <div>
        <strong>Payment Link</strong>
        <p>${escapeHtml(qrValue)}</p>
        <small>Use this link as the QR/payment reference in the final invoice.</small>
      </div>
    `;
  } else {
    preview.qrBox.classList.add("qr-placeholder");
    preview.qrBox.textContent = "No QR / payment link added";
  }
}

function updateInvoicePreview() {
  preview.companyName.textContent = fields.companyName.value.trim() || "Your Company";
  preview.clientName.textContent = fields.clientName.value.trim() || "Client Name";
  preview.clientAddress.textContent = fields.clientAddress.value.trim() || "Client address";
  preview.clientCountry.textContent = fields.clientCountry.value.trim() || "Country";
  preview.clientPhone.textContent = fields.clientPhone.value.trim() || "Phone";
  preview.clientEmail.textContent = fields.clientEmail.value.trim() || "Email";
  preview.invoiceNumber.textContent = fields.invoiceNumber.value;
  preview.date.textContent = fields.invoiceDate.value || new Date().toISOString().split("T")[0];

  updateStatusBadge();
  updateLogoPreview();
  updatePaymentQrPreview();

  const products = getProducts();
  renderProductPreview(products);

  const { subtotal, taxAmount, total } = calculateTotals();
  preview.subtotal.textContent = currencyFormatter.format(subtotal);
  preview.tax.textContent = currencyFormatter.format(taxAmount);
  preview.total.textContent = currencyFormatter.format(total);
}

function validateForm() {
  let isValid = true;
  const requiredFields = [...form.querySelectorAll("[required]")];

  requiredFields.forEach((field) => {
    const hasValue = field.value.trim() !== "";
    field.classList.toggle("is-invalid", !hasValue);
    if (!hasValue) {
      isValid = false;
    }
  });

  const productRows = [...productList.querySelectorAll(".product-row")];
  const hasValidProduct = productRows.some((row) => {
    const name = row.querySelector(".product-name").value.trim();
    const amount = Number.parseFloat(row.querySelector(".product-amount").value);
    return name && amount > 0;
  });

  productRows.forEach((row) => {
    const nameInput = row.querySelector(".product-name");
    const amountInput = row.querySelector(".product-amount");
    const rowValid = nameInput.value.trim() && (Number.parseFloat(amountInput.value) || 0) > 0;
    nameInput.classList.toggle("is-invalid", !rowValid);
    amountInput.classList.toggle("is-invalid", !rowValid);
  });

  return isValid && hasValidProduct;
}

function resetForm() {
  form.reset();
  productList.innerHTML = "";
  fields.invoiceNumber.value = generateInvoiceNumber();
  setDefaultDate();
  fields.paymentStatus.value = "Unpaid";
  fields.taxRate.value = "";
  logoDataUrl = "";
  createProductRow();
  updateInvoicePreview();
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function getInitials(name) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "CG";
}

addProductBtn.addEventListener("click", () => createProductRow());

clearFormBtn.addEventListener("click", resetForm);

printBtn.addEventListener("click", () => {
  updateInvoicePreview();
  window.print();
});

logoUpload.addEventListener("change", (event) => {
  const [file] = event.target.files;
  if (!file) {
    logoDataUrl = "";
    updateInvoicePreview();
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    logoDataUrl = reader.result;
    updateInvoicePreview();
  };
  reader.readAsDataURL(file);
});

form.addEventListener("input", (event) => {
  if (event.target.matches("input, textarea, select")) {
    event.target.classList.remove("is-invalid");
  }
  updateInvoicePreview();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!validateForm()) {
    updateInvoicePreview();
    alert("Please complete all required fields and add at least one valid product before generating the invoice.");
    return;
  }

  updateInvoicePreview();
  window.print();
});

resetForm();
