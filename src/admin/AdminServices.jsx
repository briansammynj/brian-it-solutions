import { useCallback, useEffect, useState } from "react";
import {
  Search,
  RefreshCw,
  Plus,
  Eye,
  X,
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertTriangle,
  UserRound,
  CalendarDays,
  Mail,
  Phone,
  Building2,
  Filter,
  LoaderCircle,
} from "lucide-react";

import "./AdminServices.css";

const API_URL = "/api/admin/services";

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const SERVICE_TYPES = [
  "POS Systems",
  "IT Support",
  "Networking",
  "Business Systems",
  "IT Helpdesk",
  "Hardware",
  "Software Installation",
  "System Integration",
  "Other",
];

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatStatus(status) {
  return (
    STATUS_OPTIONS.find((option) => option.value === status)?.label ||
    status ||
    "Unknown"
  );
}

function formatPriority(priority) {
  return (
    PRIORITY_OPTIONS.find((option) => option.value === priority)?.label ||
    priority ||
    "Medium"
  );
}

function AdminServices() {
  const [requests, setRequests] = useState([]);
  const [staff, setStaff] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [assignedFilter, setAssignedFilter] = useState("");

  const [selectedRequest, setSelectedRequest] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    customer_id: "",
    assigned_to: "",
    service_type: "IT Support",
    subject: "",
    description: "",
    priority: "medium",
  });

  const fetchRequests = useCallback(async (showRefresh = false) => {
    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (priorityFilter) params.set("priority", priorityFilter);
      if (assignedFilter) params.set("assigned_to", assignedFilter);

      const query = params.toString();

      const response = await fetch(
        `${API_URL}${query ? `?${query}` : ""}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load service requests.");
      }

      setRequests(data.requests || []);
      setStaff(data.staff || []);
      setCustomers(data.customers || []);
      setSummary(data.summary || {});
    } catch (err) {
      setError(err.message || "Something went wrong while loading requests.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, statusFilter, priorityFilter, assignedFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchRequests();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchRequests]);

  const openRequestDetails = async (id) => {
    setSelectedRequest(null);
    setDetailsLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}?id=${id}`, {
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load request details.");
      }

      setSelectedRequest(data.request);
    } catch (err) {
      setError(err.message || "Unable to load request details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const updateRequest = async (id, changes) => {
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}?id=${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(changes),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update service request.");
      }

      setSuccess("Service request updated successfully.");

      await fetchRequests(true);

      if (selectedRequest?.id === id) {
        await openRequestDetails(id);
      }
    } catch (err) {
      setError(err.message || "Unable to update service request.");
    }
  };

  const createRequest = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        customer_id: form.customer_id || null,
        assigned_to: form.assigned_to || null,
        service_type: form.service_type,
        subject: form.subject.trim(),
        description: form.description.trim(),
        priority: form.priority,
      };

      const response = await fetch(API_URL, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to create service request.");
      }

      setShowCreateModal(false);

      setForm({
        customer_id: "",
        assigned_to: "",
        service_type: "IT Support",
        subject: "",
        description: "",
        priority: "medium",
      });

      setSuccess("Service request created successfully.");

      await fetchRequests(true);
    } catch (err) {
      setError(err.message || "Unable to create service request.");
    } finally {
      setSaving(false);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("");
    setPriorityFilter("");
    setAssignedFilter("");
  };

  const closeDetails = () => {
    setSelectedRequest(null);
  };

  return (
    <div className="admin-dashboard services-page">
      <div className="admin-page-heading services-heading">
        <div>
          <span className="admin-eyebrow">OPERATIONS MANAGEMENT</span>
          <h1>Service Requests</h1>
          <p>
            Manage customer service requests, assignments, priorities and
            progress.
          </p>
        </div>

        <div className="services-heading-actions">
          <button
            className="services-secondary-button"
            onClick={() => fetchRequests(true)}
            disabled={refreshing}
          >
            <RefreshCw
              size={17}
              className={refreshing ? "services-spin" : ""}
            />
            Refresh
          </button>

          <button
            className="services-primary-button"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus size={18} />
            New Request
          </button>
        </div>
      </div>

      {error && (
        <div className="services-alert services-alert-error">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error">
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="services-alert services-alert-success">
          <CheckCircle2 size={18} />
          <span>{success}</span>
          <button onClick={() => setSuccess("")} aria-label="Dismiss message">
            <X size={17} />
          </button>
        </div>
      )}

      <div className="services-summary-grid">
        <div className="services-summary-card">
          <div className="services-summary-icon blue">
            <ClipboardList size={21} />
          </div>
          <div>
            <span>Total Requests</span>
            <strong>{summary.total ?? 0}</strong>
          </div>
        </div>

        <div className="services-summary-card">
          <div className="services-summary-icon orange">
            <Clock size={21} />
          </div>
          <div>
            <span>Pending</span>
            <strong>{summary.pending ?? 0}</strong>
          </div>
        </div>

        <div className="services-summary-card">
          <div className="services-summary-icon purple">
            <LoaderCircle size={21} />
          </div>
          <div>
            <span>In Progress</span>
            <strong>{summary.in_progress ?? 0}</strong>
          </div>
        </div>

        <div className="services-summary-card">
          <div className="services-summary-icon green">
            <CheckCircle2 size={21} />
          </div>
          <div>
            <span>Completed</span>
            <strong>{summary.completed ?? 0}</strong>
          </div>
        </div>

        <div className="services-summary-card">
          <div className="services-summary-icon red">
            <AlertTriangle size={21} />
          </div>
          <div>
            <span>Urgent</span>
            <strong>{summary.urgent ?? 0}</strong>
          </div>
        </div>
      </div>

      <div className="services-content-card">
        <div className="services-toolbar">
          <div className="services-search-box">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search customer, subject or service..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="services-filter-group">
            <div className="services-filter">
              <Filter size={16} />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">All statuses</option>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <select
              className="services-filter-select"
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
            >
              <option value="">All priorities</option>
              {PRIORITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} Priority
                </option>
              ))}
            </select>

            <select
              className="services-filter-select"
              value={assignedFilter}
              onChange={(event) => setAssignedFilter(event.target.value)}
            >
              <option value="">All assignments</option>
              <option value="unassigned">Unassigned</option>
              {staff.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>

            {(search || statusFilter || priorityFilter || assignedFilter) && (
              <button
                className="services-clear-button"
                onClick={clearFilters}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="services-table-heading">
          <div>
            <h2>All Service Requests</h2>
            <p>{requests.length} request(s) displayed</p>
          </div>
        </div>

        {loading ? (
          <div className="services-loading">
            <LoaderCircle size={28} className="services-spin" />
            <span>Loading service requests...</span>
          </div>
        ) : requests.length === 0 ? (
          <div className="services-empty">
            <ClipboardList size={38} />
            <h3>No service requests found</h3>
            <p>
              There are no requests matching your current search or filters.
            </p>
            <button onClick={clearFilters}>Clear filters</button>
          </div>
        ) : (
          <div className="services-table-wrapper">
            <table className="services-table">
              <thead>
                <tr>
                  <th>REQUEST</th>
                  <th>CUSTOMER</th>
                  <th>ASSIGNED TO</th>
                  <th>PRIORITY</th>
                  <th>STATUS</th>
                  <th>DATE</th>
                  <th>ACTION</th>
                </tr>
              </thead>

              <tbody>
                {requests.map((request) => (
                  <tr key={request.id}>
                    <td>
                      <div className="services-request-cell">
                        <strong>{request.subject}</strong>
                        <span>{request.service_type}</span>
                        <small>Request #{request.id}</small>
                      </div>
                    </td>

                    <td>
                      <div className="services-customer-cell">
                        <strong>
                          {request.customer_name || "Unregistered customer"}
                        </strong>
                        <span>{request.customer_email || "—"}</span>
                      </div>
                    </td>

                    <td>
                      {request.assigned_to_name ? (
                        <div className="services-assignee">
                          <UserRound size={15} />
                          {request.assigned_to_name}
                        </div>
                      ) : (
                        <span className="services-unassigned">
                          Unassigned
                        </span>
                      )}
                    </td>

                    <td>
                      <span
                        className={`services-priority priority-${request.priority}`}
                      >
                        {formatPriority(request.priority)}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`services-status status-${request.status}`}
                      >
                        {formatStatus(request.status)}
                      </span>
                    </td>

                    <td>{formatDate(request.created_at)}</td>

                    <td>
                      <button
                        className="services-view-button"
                        onClick={() => openRequestDetails(request.id)}
                        title="View request"
                      >
                        <Eye size={17} />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detailsLoading && (
        <div className="services-modal-overlay">
          <div className="services-loading-modal">
            <LoaderCircle size={30} className="services-spin" />
            <p>Loading request details...</p>
          </div>
        </div>
      )}

      {selectedRequest && (
        <div
          className="services-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDetails();
          }}
        >
          <div className="services-modal services-details-modal">
            <div className="services-modal-header">
              <div>
                <span className="admin-eyebrow">SERVICE REQUEST</span>
                <h2>{selectedRequest.subject}</h2>
                <p>Request #{selectedRequest.id}</p>
              </div>

              <button
                className="services-modal-close"
                onClick={closeDetails}
                aria-label="Close"
              >
                <X size={21} />
              </button>
            </div>

            <div className="services-details-body">
              <div className="services-detail-section">
                <h3>Request Information</h3>

                <div className="services-detail-grid">
                  <div>
                    <span>Service Type</span>
                    <strong>{selectedRequest.service_type || "—"}</strong>
                  </div>

                  <div>
                    <span>Created On</span>
                    <strong>
                      <CalendarDays size={15} />
                      {formatDate(selectedRequest.created_at)}
                    </strong>
                  </div>

                  <div>
                    <span>Priority</span>
                    <strong>
                      <span
                        className={`services-priority priority-${selectedRequest.priority}`}
                      >
                        {formatPriority(selectedRequest.priority)}
                      </span>
                    </strong>
                  </div>

                  <div>
                    <span>Current Status</span>
                    <strong>
                      <span
                        className={`services-status status-${selectedRequest.status}`}
                      >
                        {formatStatus(selectedRequest.status)}
                      </span>
                    </strong>
                  </div>
                </div>

                <div className="services-description">
                  <span>Description</span>
                  <p>
                    {selectedRequest.description ||
                      "No additional description provided."}
                  </p>
                </div>
              </div>

              <div className="services-detail-section">
                <h3>Customer Information</h3>

                <div className="services-customer-details">
                  <div>
                    <UserRound size={17} />
                    <span>{selectedRequest.customer_name || "—"}</span>
                  </div>

                  <div>
                    <Mail size={17} />
                    <span>{selectedRequest.customer_email || "—"}</span>
                  </div>

                  <div>
                    <Phone size={17} />
                    <span>{selectedRequest.customer_phone || "—"}</span>
                  </div>

                  <div>
                    <Building2 size={17} />
                    <span>{selectedRequest.customer_company || "—"}</span>
                  </div>
                </div>
              </div>

              <div className="services-detail-section">
                <h3>Manage Request</h3>

                <div className="services-management-grid">
                  <label>
                    Status
                    <select
                      value={selectedRequest.status}
                      onChange={(event) =>
                        updateRequest(selectedRequest.id, {
                          status: event.target.value,
                        })
                      }
                    >
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Priority
                    <select
                      value={selectedRequest.priority}
                      onChange={(event) =>
                        updateRequest(selectedRequest.id, {
                          priority: event.target.value,
                        })
                      }
                    >
                      {PRIORITY_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="services-assignment-field">
                    Assign Staff
                    <select
                      value={selectedRequest.assigned_to || ""}
                      onChange={(event) =>
                        updateRequest(selectedRequest.id, {
                          assigned_to: event.target.value || null,
                        })
                      }
                    >
                      <option value="">Unassigned</option>
                      {staff.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}
                        </option>
                      ))}
                    </select>

                    {staff.length === 0 && (
                      <small>
                        No staff accounts available. Add staff members first.
                      </small>
                    )}
                  </label>
                </div>
              </div>
            </div>

            <div className="services-modal-footer">
              <button
                className="services-secondary-button"
                onClick={closeDetails}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div
          className="services-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowCreateModal(false);
            }
          }}
        >
          <div className="services-modal">
            <div className="services-modal-header">
              <div>
                <span className="admin-eyebrow">NEW REQUEST</span>
                <h2>Create Service Request</h2>
                <p>Record a new customer service request.</p>
              </div>

              <button
                className="services-modal-close"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={createRequest}>
              <div className="services-form-body">
                <label>
                  Customer
                  <select
                    value={form.customer_id}
                    onChange={(event) =>
                      setForm({ ...form, customer_id: event.target.value })
                    }
                  >
                    <option value="">No customer selected</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name}
                        {customer.company ? ` — ${customer.company}` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Service Type <span className="services-required">*</span>
                  <select
                    value={form.service_type}
                    onChange={(event) =>
                      setForm({ ...form, service_type: event.target.value })
                    }
                    required
                  >
                    {SERVICE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Subject <span className="services-required">*</span>
                  <input
                    type="text"
                    value={form.subject}
                    onChange={(event) =>
                      setForm({ ...form, subject: event.target.value })
                    }
                    placeholder="Enter request subject"
                    required
                    maxLength={255}
                  />
                </label>

                <label>
                  Description
                  <textarea
                    value={form.description}
                    onChange={(event) =>
                      setForm({ ...form, description: event.target.value })
                    }
                    placeholder="Describe the service required..."
                    rows={4}
                  />
                </label>

                <div className="services-form-row">
                  <label>
                    Priority
                    <select
                      value={form.priority}
                      onChange={(event) =>
                        setForm({ ...form, priority: event.target.value })
                      }
                    >
                      {PRIORITY_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Assign Staff
                    <select
                      value={form.assigned_to}
                      onChange={(event) =>
                        setForm({ ...form, assigned_to: event.target.value })
                      }
                    >
                      <option value="">Unassigned</option>
                      {staff.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {staff.length === 0 && (
                  <div className="services-info-note">
                    No staff accounts are available yet. You can create this
                    request and assign it later.
                  </div>
                )}
              </div>

              <div className="services-modal-footer">
                <button
                  type="button"
                  className="services-secondary-button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="services-primary-button"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <LoaderCircle size={17} className="services-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus size={17} />
                      Create Request
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminServices;