import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Plus,
  Eye,
  X,
  FileText,
  Wallet,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  UserRound,
  Mail,
  Phone,
  Building2,
  CreditCard,
  Printer,
  MessageCircle,
  LoaderCircle,
  Send,
  Receipt,
  Trash2,
} from "lucide-react";

import "./AdminInvoices.css";

const INVOICES_API = "/api/admin/invoices";
const DASHBOARD_API = `${INVOICES_API}?view=dashboard`;
const PAYMENTS_API = "/api/admin/invoice-payments";
const CUSTOMERS_API = "/api/admin/customers";

const today = new Date().toISOString().slice(0, 10);

const EMPTY_ITEM = {
  description: "",
  quantity: "1",
  unit_price: "",
};

function formatMoney(value) {
  const amount = Number(value || 0);

  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function getPaymentStatus(invoice) {
  if (invoice.status !== "issued") {
    return invoice.status;
  }

  const total = Number(invoice.total_amount || 0);
  const paid = Number(invoice.amount_paid || 0);

  if (paid >= total) return "paid";
  if (paid > 0) return "partially_paid";

  if (
    invoice.due_date &&
    new Date(invoice.due_date) < new Date(`${today}T00:00:00`)
  ) {
    return "overdue";
  }

  return "unpaid";
}

function paymentStatusLabel(status) {
  const labels = {
    draft: "Draft",
    issued: "Issued",
    cancelled: "Cancelled",
    paid: "Paid",
    partially_paid: "Partially Paid",
    unpaid: "Unpaid",
    overdue: "Overdue",
  };

  return labels[status] || status;
}

function getInvoiceBalance(invoice) {
  return Math.max(
    0,
    Number(invoice.total_amount || 0) -
      Number(invoice.amount_paid || 0)
  );
}

function AdminInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [statistics, setStatistics] = useState({});
  const [recentInvoices, setRecentInvoices] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const [form, setForm] = useState({
    customer_id: "",
    invoice_date: today,
    due_date: "",
    discount_amount: "0.00",
    tax_amount: "0.00",
    notes: "",
    payment_instructions: "",
    items: [{ ...EMPTY_ITEM }],
  });

  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    payment_method: "mpesa",
    transaction_reference: "",
    payment_date: today,
    notes: "",
  });

  // ==========================================
  // LOAD INVOICE DATA
  // ==========================================

  const fetchInvoices = useCallback(async () => {
    const params = new URLSearchParams();

    if (search.trim()) {
      params.set("search", search.trim());
    }

    if (statusFilter !== "all") {
      params.set("status", statusFilter);
    }

    const response = await fetch(
      `${INVOICES_API}?${params.toString()}`,
      { credentials: "include" }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load invoices.");
    }

    setInvoices(data.invoices || []);
  }, [search, statusFilter]);

  const fetchDashboard = useCallback(async () => {
    const response = await fetch(DASHBOARD_API, {
      credentials: "include",
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || "Unable to load invoice statistics."
      );
    }

    setStatistics(data.statistics || {});
    setRecentInvoices(data.recent_invoices || []);
  }, []);

  const fetchCustomers = useCallback(async () => {
    const response = await fetch(CUSTOMERS_API, {
      credentials: "include",
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load customers.");
    }

    setCustomers(data.customers || []);
  }, []);

  const loadPage = useCallback(async (showRefresh = false) => {
    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      await Promise.all([
        fetchInvoices(),
        fetchDashboard(),
        fetchCustomers(),
      ]);
    } catch (err) {
      setError(err.message || "Unable to load invoice information.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchInvoices, fetchDashboard, fetchCustomers]);

 useEffect(() => {
  let active = true;

  Promise.resolve().then(() => {
    if (active) {
      loadPage();
    }
  });

  return () => {
    active = false;
  };
}, [loadPage]);

  // ==========================================
  // INVOICE FORM
  // ==========================================

  const updateForm = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const updateItem = (index, field, value) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value }
          : item
      ),
    }));
  };

  const addItem = () => {
    setForm((current) => ({
      ...current,
      items: [...current.items, { ...EMPTY_ITEM }],
    }));
  };

  const removeItem = (index) => {
    setForm((current) => ({
      ...current,
      items:
        current.items.length > 1
          ? current.items.filter((_, itemIndex) => itemIndex !== index)
          : current.items,
    }));
  };

  const invoiceTotals = useMemo(() => {
    const subtotal = form.items.reduce((sum, item) => {
      const quantity = Number(item.quantity || 0);
      const price = Number(item.unit_price || 0);

      return sum + quantity * price;
    }, 0);

    const discount = Math.max(
      0,
      Number(form.discount_amount || 0)
    );

    const tax = Math.max(0, Number(form.tax_amount || 0));

    return {
      subtotal,
      discount,
      tax,
      total: Math.max(0, subtotal - discount + tax),
    };
  }, [form.items, form.discount_amount, form.tax_amount]);

  const resetForm = () => {
    setForm({
      customer_id: "",
      invoice_date: today,
      due_date: "",
      discount_amount: "0.00",
      tax_amount: "0.00",
      notes: "",
      payment_instructions: "",
      items: [{ ...EMPTY_ITEM }],
    });
  };

  const createInvoice = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.customer_id) {
      setError("Please select a customer.");
      return;
    }

    if (!form.items.length || form.items.some(
      (item) =>
        !item.description.trim() ||
        Number(item.quantity) <= 0 ||
        item.unit_price === "" ||
        Number(item.unit_price) < 0
    )) {
      setError("Please complete all invoice items correctly.");
      return;
    }

    if (invoiceTotals.total <= 0) {
      setError("The invoice total must be greater than zero.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(INVOICES_API, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          items: form.items.map((item) => ({
            description: item.description.trim(),
            quantity: item.quantity,
            unit_price: item.unit_price,
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to create invoice.");
      }

      setSuccess(
        `Invoice ${data.invoice.invoice_number} created successfully.`
      );

      setShowCreateModal(false);
      resetForm();

      await loadPage(true);
    } catch (err) {
      setError(err.message || "Unable to create invoice.");
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // INVOICE DETAILS
  // ==========================================

  const viewInvoice = async (invoiceId) => {
    setSelectedInvoice(null);
    setDetailsLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${INVOICES_API}?id=${invoiceId}`,
        { credentials: "include" }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to retrieve invoice.");
      }

      setSelectedInvoice({
        ...data.invoice,
        items: data.items || [],
        payments: data.payments || [],
      });
    } catch (err) {
      setError(err.message || "Unable to retrieve invoice.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const issueInvoice = async (invoiceId) => {
    const confirmed = window.confirm(
      "Issue this invoice? Once issued, it can be shared with the customer and payments can be recorded."
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(`${INVOICES_API}?id=${invoiceId}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "issue" }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to issue invoice.");
      }

      setSuccess("Invoice issued successfully.");

      await loadPage(true);
      await viewInvoice(invoiceId);
    } catch (err) {
      setError(err.message || "Unable to issue invoice.");
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // PAYMENTS
  // ==========================================

  const openPaymentModal = () => {
    if (!selectedInvoice) return;

    setPaymentForm({
      amount: getInvoiceBalance(selectedInvoice).toFixed(2),
      payment_method: "mpesa",
      transaction_reference: "",
      payment_date: today,
      notes: "",
    });

    setShowPaymentModal(true);
  };

  const recordPayment = async (event) => {
    event.preventDefault();

    if (!selectedInvoice) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(PAYMENTS_API, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          invoice_id: selectedInvoice.id,
          ...paymentForm,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to record payment."
        );
      }

      setShowPaymentModal(false);
      setSuccess("Payment recorded successfully.");

      await loadPage(true);
      await viewInvoice(selectedInvoice.id);
    } catch (err) {
      setError(err.message || "Unable to record payment.");
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // INVOICE SHARING
  // ==========================================

  const printInvoice = () => {
    window.print();
  };

  const shareWhatsApp = (invoice) => {
    const balance = getInvoiceBalance(invoice);

    const message = [
      `Hello ${invoice.customer_name},`,
      "",
      `Please find your invoice from BM Integrated Technologies.`,
      `Invoice: ${invoice.invoice_number}`,
      `Date: ${formatDate(invoice.invoice_date)}`,
      `Due date: ${formatDate(invoice.due_date)}`,
      `Total: ${formatMoney(invoice.total_amount)}`,
      `Amount paid: ${formatMoney(invoice.amount_paid)}`,
      `Balance: ${formatMoney(balance)}`,
      "",
      "Thank you for your business.",
    ].join("\n");

    window.open(
      `https://wa.me/${String(invoice.customer_phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  // ==========================================
  // SUMMARY VALUES
  // ==========================================

  const summaryCards = [
    {
      label: "Total Invoices",
      value: statistics.total_invoices || 0,
      icon: FileText,
      color: "blue",
    },
    {
      label: "Total Invoiced",
      value: formatMoney(statistics.total_invoiced),
      icon: TrendingUp,
      color: "purple",
    },
    {
      label: "Amount Received",
      value: formatMoney(statistics.total_received),
      icon: Wallet,
      color: "green",
    },
    {
      label: "Outstanding",
      value: formatMoney(statistics.outstanding_amount),
      icon: CreditCard,
      color: "orange",
    },
    {
      label: "Overdue Invoices",
      value: statistics.overdue_invoices || 0,
      icon: AlertTriangle,
      color: "red",
    },
  ];

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="invoices-page">

      {/* PAGE HEADER */}

      <div className="invoices-heading">
        <div>
          <p className="admin-eyebrow">BUSINESS MANAGEMENT</p>
          <h1>Invoices</h1>
          <p>Create invoices, track payments and manage customer billing.</p>
        </div>

        <div className="invoices-heading-actions">
          <button
            className="invoices-secondary-button"
            onClick={() => loadPage(true)}
            disabled={refreshing}
          >
            <RefreshCw
              size={16}
              className={refreshing ? "invoices-spin" : ""}
            />
            Refresh
          </button>

          <button
            className="invoices-primary-button"
            onClick={() => {
              setError("");
              setShowCreateModal(true);
            }}
          >
            <Plus size={17} />
            Create Invoice
          </button>
        </div>
      </div>

      {/* ALERTS */}

      {error && (
        <div className="invoices-alert invoices-alert-error">
          <AlertTriangle size={17} />
          <span>{error}</span>
          <button onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="invoices-alert invoices-alert-success">
          <CheckCircle2 size={17} />
          <span>{success}</span>
          <button onClick={() => setSuccess("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <div className="invoices-summary-grid">
        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
            <div className="invoices-summary-card" key={card.label}>
              <div className={`invoices-summary-icon ${card.color}`}>
                <Icon size={21} />
              </div>

              <div>
                <span>{card.label}</span>
                <strong>{card.value}</strong>
              </div>
            </div>
          );
        })}
      </div>

      {/* RECENT INVOICES */}

      <div className="invoices-content-card invoices-recent-card">
        <div className="invoices-table-heading">
          <div>
            <h2>Recent Invoices</h2>
            <p>Your latest invoice activity.</p>
          </div>
        </div>

        {recentInvoices.length === 0 ? (
          <div className="invoices-empty-small">
            No invoices have been created yet.
          </div>
        ) : (
          <div className="invoices-recent-list">
            {recentInvoices.slice(0, 5).map((invoice) => (
              <button
                className="invoices-recent-item"
                key={invoice.id}
                onClick={() => viewInvoice(invoice.id)}
              >
                <div className="invoices-recent-icon">
                  <Receipt size={19} />
                </div>

                <div className="invoices-recent-info">
                  <strong>{invoice.invoice_number}</strong>
                  <span>{invoice.customer_name}</span>
                </div>

                <div className="invoices-recent-amount">
                  <strong>{formatMoney(invoice.total_amount)}</strong>
                  <span>{paymentStatusLabel(getPaymentStatus(invoice))}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* INVOICE DIRECTORY */}

      <div className="invoices-content-card">
        <div className="invoices-toolbar">
          <div className="invoices-search-box">
            <Search size={17} />
            <input
              type="text"
              placeholder="Search invoice number or customer..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="invoices-filter-group">
            <select
              className="invoices-filter-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All Invoices</option>
              <option value="draft">Draft</option>
              <option value="issued">Issued</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="invoices-table-heading">
          <div>
            <h2>Invoice Directory</h2>
            <p>{invoices.length} invoice(s) found.</p>
          </div>
        </div>

        {loading ? (
          <div className="invoices-loading">
            <LoaderCircle size={27} className="invoices-spin" />
            <span>Loading invoices...</span>
          </div>
        ) : invoices.length === 0 ? (
          <div className="invoices-empty">
            <FileText size={35} />
            <h3>No invoices found</h3>
            <p>Create an invoice to get started.</p>
            <button onClick={() => setShowCreateModal(true)}>
              <Plus size={15} />
              Create Invoice
            </button>
          </div>
        ) : (
          <div className="invoices-table-wrapper">
            <table className="invoices-table">
              <thead>
                <tr>
                  <th>INVOICE</th>
                  <th>CUSTOMER</th>
                  <th>INVOICE DATE</th>
                  <th>DUE DATE</th>
                  <th>TOTAL</th>
                  <th>PAID</th>
                  <th>BALANCE</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>

              <tbody>
                {invoices.map((invoice) => {
                  const paymentStatus = getPaymentStatus(invoice);

                  return (
                    <tr key={invoice.id}>
                      <td>
                        <div className="invoices-number-cell">
                          <strong>{invoice.invoice_number}</strong>
                          <span>{invoice.status}</span>
                        </div>
                      </td>

                      <td>
                        <div className="invoices-customer-cell">
                          <strong>{invoice.customer_name}</strong>
                          <span>{invoice.customer_email}</span>
                        </div>
                      </td>

                      <td>{formatDate(invoice.invoice_date)}</td>
                      <td>{formatDate(invoice.due_date)}</td>
                      <td>{formatMoney(invoice.total_amount)}</td>
                      <td>{formatMoney(invoice.amount_paid)}</td>
                      <td>{formatMoney(getInvoiceBalance(invoice))}</td>

                      <td>
                        <span className={`invoices-status status-${paymentStatus}`}>
                          {paymentStatusLabel(paymentStatus)}
                        </span>
                      </td>

                      <td>
                        <button
                          className="invoices-view-button"
                          onClick={() => viewInvoice(invoice.id)}
                        >
                          <Eye size={14} />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE INVOICE MODAL */}

      {showCreateModal && (
        <div
          className="invoices-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setShowCreateModal(false);
            }
          }}
        >
          <div className="invoices-modal invoices-create-modal">
            <div className="invoices-modal-header">
              <div>
                <p className="admin-eyebrow">BILLING</p>
                <h2>Create Invoice</h2>
                <p>Create a new customer invoice.</p>
              </div>

              <button
                className="invoices-modal-close"
                onClick={() => setShowCreateModal(false)}
                disabled={saving}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={createInvoice}>
              <div className="invoices-form-body">

                {error && (
                <div className="invoices-alert invoices-alert-error">
                    <AlertTriangle size={17} />
                    <span>{error}</span>
                    <button type="button" onClick={() => setError("")}>
                    <X size={16} />
                    </button>
                </div>
                )}

                <div className="invoices-form-section">
                  <h3>Customer Information</h3>

                  <label>
                    Select Customer <span className="invoices-required">*</span>

                    <select
                      value={form.customer_id}
                      onChange={(event) =>
                        updateForm("customer_id", event.target.value)
                      }
                      required
                    >
                      <option value="">Choose an existing customer</option>

                      {customers.map((customer) => (
                        <option key={customer.id} value={customer.id}>
                          {customer.name}
                          {customer.company ? ` — ${customer.company}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  {customers.length === 0 && (
                    <div className="invoices-info-note">
                      No customers found. Add a customer in the Customers
                      section before creating an invoice.
                    </div>
                  )}
                </div>

                <div className="invoices-form-section">
                  <h3>Invoice Dates</h3>

                  <div className="invoices-form-row">
                    <label>
                      Invoice Date <span className="invoices-required">*</span>
                      <input
                        type="date"
                        value={form.invoice_date}
                        onChange={(event) =>
                          updateForm("invoice_date", event.target.value)
                        }
                        required
                      />
                    </label>

                    <label>
                      Due Date
                      <input
                        type="date"
                        min={form.invoice_date}
                        value={form.due_date}
                        onChange={(event) =>
                          updateForm("due_date", event.target.value)
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="invoices-form-section">
                  <div className="invoices-section-heading">
                    <h3>Invoice Items</h3>

                    <button
                      type="button"
                      className="invoices-add-item-button"
                      onClick={addItem}
                    >
                      <Plus size={14} />
                      Add Item
                    </button>
                  </div>

                  {form.items.map((item, index) => (
                    <div className="invoices-item-row" key={index}>
                      <label className="invoices-item-description">
                        Description
                        <input
                          type="text"
                          placeholder="e.g. POS system installation"
                          maxLength={500}
                          value={item.description}
                          onChange={(event) =>
                            updateItem(index, "description", event.target.value)
                          }
                          required
                        />
                      </label>

                      <label>
                        Quantity
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          onChange={(event) =>
                            updateItem(index, "quantity", event.target.value)
                          }
                          required
                        />
                      </label>

                      <label>
                        Unit Price (KES)
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={item.unit_price}
                          onChange={(event) =>
                            updateItem(index, "unit_price", event.target.value)
                          }
                          required
                        />
                      </label>

                      <div className="invoices-item-total">
                        <span>Line Total</span>
                        <strong>
                          {formatMoney(
                            Number(item.quantity || 0) *
                            Number(item.unit_price || 0)
                          )}
                        </strong>
                      </div>

                      <button
                        type="button"
                        className="invoices-remove-item"
                        onClick={() => removeItem(index)}
                        disabled={form.items.length === 1}
                        title="Remove item"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="invoices-form-section">
                  <h3>Adjustments</h3>

                  <div className="invoices-form-row">
                    <label>
                      Discount Amount (KES)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.discount_amount}
                        onChange={(event) =>
                          updateForm("discount_amount", event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Tax Amount (KES)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.tax_amount}
                        onChange={(event) =>
                          updateForm("tax_amount", event.target.value)
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="invoices-total-panel">
                  <div>
                    <span>Subtotal</span>
                    <strong>{formatMoney(invoiceTotals.subtotal)}</strong>
                  </div>

                  <div>
                    <span>Discount</span>
                    <strong>- {formatMoney(invoiceTotals.discount)}</strong>
                  </div>

                  <div>
                    <span>Tax</span>
                    <strong>{formatMoney(invoiceTotals.tax)}</strong>
                  </div>

                  <div className="invoices-grand-total">
                    <span>Total Amount</span>
                    <strong>{formatMoney(invoiceTotals.total)}</strong>
                  </div>
                </div>

                <div className="invoices-form-section">
                  <h3>Additional Information</h3>

                  <label>
                    Payment Instructions
                    <textarea
                      rows="3"
                      maxLength={10000}
                      placeholder="Enter payment instructions for the customer..."
                      value={form.payment_instructions}
                      onChange={(event) =>
                        updateForm("payment_instructions", event.target.value)
                      }
                    />
                  </label>

                  <label>
                    Invoice Notes
                    <textarea
                      rows="3"
                      maxLength={10000}
                      placeholder="Optional notes..."
                      value={form.notes}
                      onChange={(event) =>
                        updateForm("notes", event.target.value)
                      }
                    />
                  </label>
                </div>
              </div>

              <div className="invoices-modal-footer">
                <button
                  type="button"
                  className="invoices-secondary-button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="invoices-primary-button"
                  disabled={saving || customers.length === 0}
                >
                  {saving ? (
                    <LoaderCircle size={16} className="invoices-spin" />
                  ) : (
                    <Plus size={16} />
                  )}
                  {saving ? "Creating..." : "Create Draft Invoice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INVOICE DETAILS MODAL */}

      {(detailsLoading || selectedInvoice) && (
        <div className="invoices-modal-overlay">
          <div className="invoices-modal invoices-details-modal">
            {detailsLoading ? (
              <div className="invoices-loading-modal">
                <LoaderCircle size={27} className="invoices-spin" />
                Loading invoice details...
              </div>
            ) : selectedInvoice && (
              <>
                <div className="invoices-modal-header">
                  <div>
                    <p className="admin-eyebrow">INVOICE DETAILS</p>
                    <h2>{selectedInvoice.invoice_number}</h2>
                    <p>
                      Created {formatDate(selectedInvoice.created_at)}
                    </p>
                  </div>

                  <button
                    className="invoices-modal-close"
                    onClick={() => setSelectedInvoice(null)}
                  >
                    <X size={19} />
                  </button>
                </div>

                <div className="invoices-details-body">
                  <div className="invoices-detail-top">
                    <div>
                      <span>Invoice Status</span>
                      <strong className={`invoices-status status-${getPaymentStatus(selectedInvoice)}`}>
                        {paymentStatusLabel(getPaymentStatus(selectedInvoice))}
                      </strong>
                    </div>

                    <div>
                      <span>Invoice Total</span>
                      <strong>{formatMoney(selectedInvoice.total_amount)}</strong>
                    </div>

                    <div>
                      <span>Outstanding Balance</span>
                      <strong>{formatMoney(getInvoiceBalance(selectedInvoice))}</strong>
                    </div>
                  </div>

                  <div className="invoices-detail-section">
                    <h3>Customer Information</h3>

                    <div className="invoices-customer-details">
                      <div>
                        <UserRound size={16} />
                        <span>{selectedInvoice.customer_name}</span>
                      </div>

                      <div>
                        <Mail size={16} />
                        <span>{selectedInvoice.customer_email}</span>
                      </div>

                      <div>
                        <Phone size={16} />
                        <span>{selectedInvoice.customer_phone || "Not provided"}</span>
                      </div>

                      <div>
                        <Building2 size={16} />
                        <span>{selectedInvoice.customer_company || "Individual customer"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="invoices-detail-section">
                    <h3>Invoice Information</h3>

                    <div className="invoices-detail-grid">
                      <div>
                        <span>Invoice Date</span>
                        <strong>{formatDate(selectedInvoice.invoice_date)}</strong>
                      </div>

                      <div>
                        <span>Due Date</span>
                        <strong>{formatDate(selectedInvoice.due_date)}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="invoices-detail-section">
                    <h3>Invoice Items</h3>

                    <div className="invoices-detail-items">
                      {selectedInvoice.items.map((item) => (
                        <div key={item.id} className="invoices-detail-item">
                          <div>
                            <strong>{item.description}</strong>
                            <span>
                              {Number(item.quantity).toFixed(2)} × {formatMoney(item.unit_price)}
                            </span>
                          </div>

                          <strong>{formatMoney(item.line_total)}</strong>
                        </div>
                      ))}
                    </div>

                    <div className="invoices-detail-totals">
                      <div>
                        <span>Subtotal</span>
                        <strong>{formatMoney(selectedInvoice.subtotal)}</strong>
                      </div>

                      <div>
                        <span>Discount</span>
                        <strong>- {formatMoney(selectedInvoice.discount_amount)}</strong>
                      </div>

                      <div>
                        <span>Tax</span>
                        <strong>{formatMoney(selectedInvoice.tax_amount)}</strong>
                      </div>

                      <div className="invoices-detail-grand-total">
                        <span>Total</span>
                        <strong>{formatMoney(selectedInvoice.total_amount)}</strong>
                      </div>
                    </div>
                  </div>

                  {selectedInvoice.notes && (
                    <div className="invoices-detail-section">
                      <h3>Notes</h3>
                      <p className="invoices-notes">
                        {selectedInvoice.notes}
                      </p>
                    </div>
                  )}

                  {selectedInvoice.payment_instructions && (
                    <div className="invoices-detail-section">
                      <h3>Payment Instructions</h3>
                      <p className="invoices-notes">
                        {selectedInvoice.payment_instructions}
                      </p>
                    </div>
                  )}

                  <div className="invoices-detail-section">
                    <h3>Payment History</h3>

                    {selectedInvoice.payments.length === 0 ? (
                      <p className="invoices-no-payments">
                        No payments have been recorded.
                      </p>
                    ) : (
                      <div className="invoices-payment-list">
                        {selectedInvoice.payments.map((payment) => (
                          <div key={payment.id}>
                            <div>
                              <strong>{formatMoney(payment.amount)}</strong>
                              <span>
                                {payment.payment_method.replace("_", " ")}
                                {payment.transaction_reference
                                  ? ` • ${payment.transaction_reference}`
                                  : ""}
                              </span>
                            </div>

                            <span>{formatDate(payment.payment_date)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="invoices-modal-footer invoices-details-footer">
                  {selectedInvoice.status === "draft" && (
                    <button
                      className="invoices-primary-button"
                      onClick={() => issueInvoice(selectedInvoice.id)}
                      disabled={saving}
                    >
                      <Send size={15} />
                      Issue Invoice
                    </button>
                  )}

                  {selectedInvoice.status === "issued" &&
                    getInvoiceBalance(selectedInvoice) > 0 && (
                      <button
                        className="invoices-primary-button"
                        onClick={openPaymentModal}
                      >
                        <CreditCard size={15} />
                        Record Payment
                      </button>
                    )}

                  <button
                    className="invoices-secondary-button"
                    onClick={() => printInvoice()}
                  >
                    <Printer size={15} />
                    Print / Save PDF
                  </button>

                  {selectedInvoice.customer_phone && (
                    <button
                      className="invoices-whatsapp-button"
                      onClick={() => shareWhatsApp(selectedInvoice)}
                    >
                      <MessageCircle size={15} />
                      WhatsApp
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* RECORD PAYMENT MODAL */}

      {showPaymentModal && selectedInvoice && (
        <div className="invoices-modal-overlay">
          <div className="invoices-modal invoices-payment-modal">
            <div className="invoices-modal-header">
              <div>
                <p className="admin-eyebrow">PAYMENT TRACKING</p>
                <h2>Record Payment</h2>
                <p>{selectedInvoice.invoice_number}</p>
              </div>

              <button
                className="invoices-modal-close"
                onClick={() => setShowPaymentModal(false)}
                disabled={saving}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={recordPayment}>
              <div className="invoices-form-body">
                <div className="invoices-payment-balance">
                  <span>Outstanding Balance</span>
                  <strong>
                    {formatMoney(getInvoiceBalance(selectedInvoice))}
                  </strong>
                </div>

                <label>
                  Payment Amount (KES)
                  <input
                    type="number"
                    min="0.01"
                    max={getInvoiceBalance(selectedInvoice)}
                    step="0.01"
                    value={paymentForm.amount}
                    onChange={(event) =>
                      setPaymentForm((current) => ({
                        ...current,
                        amount: event.target.value,
                      }))
                    }
                    required
                  />
                </label>

                <label>
                  Payment Method
                  <select
                    value={paymentForm.payment_method}
                    onChange={(event) =>
                      setPaymentForm((current) => ({
                        ...current,
                        payment_method: event.target.value,
                      }))
                    }
                  >
                    <option value="mpesa">M-Pesa</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="other">Other</option>
                  </select>
                </label>

                <label>
                  Transaction Reference
                  <input
                    type="text"
                    maxLength={150}
                    placeholder="e.g. M-Pesa transaction code"
                    value={paymentForm.transaction_reference}
                    onChange={(event) =>
                      setPaymentForm((current) => ({
                        ...current,
                        transaction_reference: event.target.value,
                      }))
                    }
                  />
                </label>

                <label>
                  Payment Date
                  <input
                    type="date"
                    value={paymentForm.payment_date}
                    onChange={(event) =>
                      setPaymentForm((current) => ({
                        ...current,
                        payment_date: event.target.value,
                      }))
                    }
                    required
                  />
                </label>

                <label>
                  Notes
                  <textarea
                    rows="3"
                    maxLength={10000}
                    value={paymentForm.notes}
                    onChange={(event) =>
                      setPaymentForm((current) => ({
                        ...current,
                        notes: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              <div className="invoices-modal-footer">
                <button
                  type="button"
                  className="invoices-secondary-button"
                  onClick={() => setShowPaymentModal(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="invoices-primary-button"
                  disabled={saving}
                >
                  {saving ? (
                    <LoaderCircle size={16} className="invoices-spin" />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}
                  {saving ? "Recording..." : "Record Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default AdminInvoices;