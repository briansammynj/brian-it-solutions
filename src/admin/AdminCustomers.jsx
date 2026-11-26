import { useCallback, useEffect, useState } from "react";

import {
  Search,
  RefreshCw,
  Users,
  UserPlus,
  Mail,
  Phone,
  Building2,
  CalendarDays,
  X,
  Eye,
  Edit,
  LoaderCircle,
  AlertCircle,
  Save,
  CheckCircle,
  BriefcaseBusiness,
  ArrowLeft,
} from "lucide-react";

import "./AdminCustomers.css";

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  company: "",
};

export default function AdminCustomers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const fetchCustomers = useCallback(async () => {
    try {
      setError("");

      const params = new URLSearchParams();

      if (search.trim()) {
        params.set("search", search.trim());
      }

      const response = await fetch(
        `/api/admin/customers?${params.toString()}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve customers."
        );
      }

      setCustomers(data.customers || []);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchCustomers]);

  function formatDate(date) {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleDateString("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function getInitials(name) {
    return (name || "C")
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }

  function handleRefresh() {
    setRefreshing(true);
    fetchCustomers();
  }

  function openAddForm() {
    setEditingCustomer(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEditForm(customer) {
    setEditingCustomer(customer);

    setForm({
      name: customer.name || "",
      email: customer.email || "",
      phone: customer.phone || "",
      company: customer.company || "",
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    setEditingCustomer(null);
    setForm(emptyForm);
  }

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSaveCustomer(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await fetch("/api/admin/customers", {
        method: editingCustomer ? "PATCH" : "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(editingCustomer ? { id: editingCustomer.id } : {}),
          ...form,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to save customer."
        );
      }

      setSuccess(data.message || "Customer saved successfully.");

      setShowForm(false);
      setEditingCustomer(null);
      setForm(emptyForm);

      await fetchCustomers();

      if (selectedCustomer) {
        await openCustomerProfile(selectedCustomer.customer.id);
      }

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function openCustomerProfile(customerId) {
    try {
      setProfileLoading(true);
      setError("");
      setSelectedCustomer(null);

      const response = await fetch(
        `/api/admin/customers?id=${customerId}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve customer profile."
        );
      }

      setSelectedCustomer(data);

    } catch (err) {
      setError(err.message);
    } finally {
      setProfileLoading(false);
    }
  }

  function closeProfile() {
    setSelectedCustomer(null);
    setError("");
  }

  const totalCustomers = customers.length;

  const totalRequests = customers.reduce(
    (total, customer) =>
      total + Number(customer.total_service_requests || 0),
    0
  );

  if (selectedCustomer) {
    const customer = selectedCustomer.customer;
    const requests = selectedCustomer.serviceRequests || [];

    return (
      <div className="admin-dashboard customers-page">

        <button
          className="customers-back-button"
          onClick={closeProfile}
        >
          <ArrowLeft size={17} />
          Back to Customers
        </button>

        <div className="admin-page-heading">
          <div>
            <p className="admin-eyebrow">
              CUSTOMER MANAGEMENT
            </p>

            <h1>Customer Profile</h1>

            <p>View customer information and service history.</p>
          </div>

          <button
            className="customers-primary-button"
            onClick={() => openEditForm(customer)}
          >
            <Edit size={17} />
            Edit Customer
          </button>
        </div>

        <div className="customer-profile-card">

          <div className="customer-profile-header">
            <div className="customer-profile-avatar">
              {getInitials(customer.name)}
            </div>

            <div>
              <h2>{customer.name}</h2>
              <p>
                {customer.company || "Individual Customer"}
              </p>

              <span className="customer-member-badge">
                Customer #{customer.id}
              </span>
            </div>
          </div>

          <div className="customer-profile-details">

            <div>
              <Mail size={19} />
              <section>
                <span>Email Address</span>
                <strong>{customer.email}</strong>
              </section>
            </div>

            <div>
              <Phone size={19} />
              <section>
                <span>Phone Number</span>
                <strong>{customer.phone || "Not provided"}</strong>
              </section>
            </div>

            <div>
              <Building2 size={19} />
              <section>
                <span>Company</span>
                <strong>{customer.company || "Not provided"}</strong>
              </section>
            </div>

            <div>
              <CalendarDays size={19} />
              <section>
                <span>Customer Since</span>
                <strong>{formatDate(customer.created_at)}</strong>
              </section>
            </div>

          </div>

        </div>

        <div className="customer-history-panel">

          <div className="customer-history-heading">
            <div>
              <h2>Service Request History</h2>
              <p>Services and support requests associated with this customer.</p>
            </div>

            <span>{requests.length} requests</span>
          </div>

          {requests.length === 0 ? (
            <div className="customers-empty-state">
              <BriefcaseBusiness size={40} />
              <h3>No service requests yet</h3>
              <p>
                Service requests linked to this customer will appear here.
              </p>
            </div>
          ) : (
            <div className="customers-table-wrapper">
              <table className="customers-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Subject</th>
                    <th>Assigned To</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>
                  {requests.map((request) => (
                    <tr key={request.id}>
                      <td>{request.service_type}</td>
                      <td>{request.subject}</td>
                      <td>
                        {request.assigned_to_name || "Unassigned"}
                      </td>
                      <td>
                        <span className={`customer-priority ${request.priority}`}>
                          {request.priority}
                        </span>
                      </td>
                      <td>
                        <span className={`customer-request-status ${request.status}`}>
                          {request.status.replace("_", " ")}
                        </span>
                      </td>
                      <td>{formatDate(request.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </div>

        {showForm && renderCustomerForm()}

      </div>
    );
  }

  function renderCustomerForm() {
    return (
      <div
        className="customer-modal-overlay"
        onClick={closeForm}
      >
        <div
          className="customer-modal"
          onClick={(event) => event.stopPropagation()}
        >

          <div className="customer-modal-heading">
            <div>
              <p className="admin-eyebrow">CUSTOMER MANAGEMENT</p>
              <h2>
                {editingCustomer ? "Edit Customer" : "Add New Customer"}
              </h2>
            </div>

            <button
              type="button"
              onClick={closeForm}
              aria-label="Close form"
            >
              <X size={21} />
            </button>
          </div>

          <form onSubmit={handleSaveCustomer}>

            <div className="customer-form-group">
              <label htmlFor="customer-name">Full Name *</label>
              <input
                id="customer-name"
                name="name"
                value={form.name}
                onChange={handleFormChange}
                placeholder="Enter customer name"
                maxLength={150}
                required
              />
            </div>

            <div className="customer-form-group">
              <label htmlFor="customer-email">Email Address *</label>
              <input
                id="customer-email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleFormChange}
                placeholder="customer@example.com"
                maxLength={255}
                required
              />
            </div>

            <div className="customer-form-group">
              <label htmlFor="customer-phone">Phone Number</label>
              <input
                id="customer-phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleFormChange}
                placeholder="+254..."
                maxLength={30}
              />
            </div>

            <div className="customer-form-group">
              <label htmlFor="customer-company">Company</label>
              <input
                id="customer-company"
                name="company"
                value={form.company}
                onChange={handleFormChange}
                placeholder="Company name"
                maxLength={150}
              />
            </div>

            {error && (
              <div className="customers-error">
                <AlertCircle size={18} />
                {error}
              </div>
            )}

            <div className="customer-modal-footer">
              <button
                type="button"
                className="customer-cancel-button"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="customers-primary-button"
                disabled={saving}
              >
                {saving ? (
                  <LoaderCircle size={17} className="customers-spinning" />
                ) : (
                  <Save size={17} />
                )}

                {saving ? "Saving..." : "Save Customer"}
              </button>
            </div>

          </form>

        </div>
      </div>
    );
  }

  return (
    <div className="admin-dashboard customers-page">

      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">BUSINESS MANAGEMENT</p>

          <h1>Customers</h1>

          <p>
            Manage your customer directory and service relationships.
          </p>
        </div>

        <div className="customers-heading-actions">

          <button
            className="customers-refresh-button"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw
              size={16}
              className={refreshing ? "customers-spinning" : ""}
            />
            Refresh
          </button>

          <button
            className="customers-primary-button"
            onClick={openAddForm}
          >
            <UserPlus size={17} />
            Add Customer
          </button>

        </div>
      </div>

      <div className="customers-summary-grid">

        <div className="customers-summary-card">
          <div className="customers-summary-icon">
            <Users size={23} />
          </div>

          <div>
            <span>Total Customers</span>
            <h2>{totalCustomers}</h2>
          </div>
        </div>

        <div className="customers-summary-card">
          <div className="customers-summary-icon requests">
            <BriefcaseBusiness size={23} />
          </div>

          <div>
            <span>Service Requests</span>
            <h2>{totalRequests}</h2>
          </div>
        </div>

      </div>

      <div className="customers-toolbar">

        <div className="customers-search">
          <Search size={19} />

          <input
            type="text"
            placeholder="Search name, email, phone or company..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

      </div>

      {error && (
        <div className="customers-error">
          <AlertCircle size={19} />
          {error}
        </div>
      )}

      {success && (
        <div className="customers-success">
          <CheckCircle size={18} />
          {success}
        </div>
      )}

      <div className="customers-table-panel">

        <div className="customers-table-heading">
          <div>
            <h2>Customer Directory</h2>
            <p>All registered customers</p>
          </div>

          <span className="customers-count">
            {customers.length} records
          </span>
        </div>

        {loading ? (
          <div className="customers-state">
            <LoaderCircle
              size={35}
              className="customers-spinning"
            />
            <p>Loading customers...</p>
          </div>
        ) : customers.length === 0 ? (
          <div className="customers-empty-state">
            <Users size={42} />
            <h3>No customers found</h3>
            <p>
              Add a customer or try a different search.
            </p>
          </div>
        ) : (
          <div className="customers-table-wrapper">

            <table className="customers-table">

              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Company</th>
                  <th>Service Requests</th>
                  <th>Date Added</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id}>

                    <td>
                      <div className="customers-table-person">
                        <div className="customers-avatar">
                          {getInitials(customer.name)}
                        </div>

                        <div>
                          <strong>{customer.name}</strong>
                          <span>{customer.email}</span>
                        </div>
                      </div>
                    </td>

                    <td>{customer.phone || "—"}</td>

                    <td>{customer.company || "Individual"}</td>

                    <td>
                      <span className="customers-request-count">
                        {customer.total_service_requests || 0}
                      </span>
                    </td>

                    <td>{formatDate(customer.created_at)}</td>

                    <td>
                      <div className="customers-row-actions">

                        <button
                          onClick={() => openCustomerProfile(customer.id)}
                          title="View customer"
                        >
                          <Eye size={16} />
                        </button>

                        <button
                          onClick={() => openEditForm(customer)}
                          title="Edit customer"
                        >
                          <Edit size={16} />
                        </button>

                      </div>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>

          </div>
        )}

      </div>

      {profileLoading && (
        <div className="customer-loading-overlay">
          <LoaderCircle size={38} className="customers-spinning" />
          <p>Loading customer profile...</p>
        </div>
      )}

      {showForm && renderCustomerForm()}

    </div>
  );
}
