import { useCallback, useEffect, useState } from "react";

import {
  Search,
  RefreshCw,
  Users,
  UserPlus,
  Mail,
  CalendarDays,
  X,
  Edit,
  LoaderCircle,
  AlertCircle,
  Save,
  CheckCircle,
  UserCheck,
  UserX,
  ShieldCheck,
  Eye,
  EyeOff,
} from "lucide-react";

import "./AdminUsers.css";

const emptyForm = {
  name: "",
  email: "",
  password: "",
};

export default function AdminUsers() {
  const [staff, setStaff] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    inactive: 0,
  });

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [showPassword, setShowPassword] = useState(false);

  const fetchStaff = useCallback(async () => {
    try {
      setError("");

      const params = new URLSearchParams();

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (status !== "all") {
        params.set("status", status);
      }

      const response = await fetch(
        `/api/admin/users?${params.toString()}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve staff members."
        );
      }

      setStaff(data.staff || []);
      setSummary(data.summary || {
        total: 0,
        active: 0,
        inactive: 0,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, status]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchStaff();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchStaff]);

  function formatDate(date) {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleDateString("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function openAddForm() {
    setEditingStaff(null);
    setForm(emptyForm);
    setShowPassword(false);
    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function openEditForm(member) {
    setEditingStaff(member);

    setForm({
      name: member.name || "",
      email: member.email || "",
      password: "",
    });

    setShowPassword(false);
    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    setEditingStaff(null);
    setForm(emptyForm);
    setShowPassword(false);
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
      };

      if (form.password) {
        payload.password = form.password;
      }

      const response = await fetch("/api/admin/users", {
        method: editingStaff ? "PATCH" : "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          editingStaff
            ? { ...payload, id: editingStaff.id }
            : payload
        ),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to save staff member."
        );
      }

      setSuccess(data.message || "Staff member saved successfully.");
      setShowForm(false);
      setEditingStaff(null);
      setForm(emptyForm);

      await fetchStaff();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

    async function toggleStatus(member) {
    const currentlyActive = Number(member.is_active) === 1;
    const action = currentlyActive ? "deactivate" : "activate";

    if (
      !window.confirm(
        `Are you sure you want to ${action} ${member.name}'s account?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const sendRequest = async (confirmDeactivation = false) => {
        return fetch("/api/admin/users", {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: member.id,
            is_active: currentlyActive ? 0 : 1,
            confirmDeactivation,
          }),
        });
      };

      let response = await sendRequest();
      let data = await response.json();

      // Check whether outstanding service requests require confirmation.
      if (response.status === 409 && data.confirmationRequired) {
        const confirmed = window.confirm(
          `${member.name} has ${data.outstandingCount} outstanding service request(s).\n\n` +
          `Existing assignments will be preserved.\n\n` +
          `Do you still want to deactivate this account?`
        );

        if (!confirmed) {
          return;
        }

        response = await sendRequest(true);
        data = await response.json();
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update staff status."
        );
      }

      setSuccess(data.message);
      await fetchStaff();

    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-dashboard staff-page">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">TEAM MANAGEMENT</span>
          <h1>Staff Management</h1>
          <p>
            Manage staff accounts, access and team information.
          </p>
        </div>

        <div className="staff-heading-actions">
          <button
            type="button"
            className="staff-button staff-button-secondary"
            onClick={() => {
              setRefreshing(true);
              fetchStaff();
            }}
            disabled={refreshing}
          >
            <RefreshCw
              size={17}
              className={refreshing ? "staff-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            className="staff-button staff-button-primary"
            onClick={openAddForm}
          >
            <UserPlus size={18} />
            Add Staff
          </button>
        </div>
      </div>

      {error && (
        <div className="staff-alert staff-alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error">
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="staff-alert staff-alert-success">
          <CheckCircle size={18} />
          <span>{success}</span>
          <button onClick={() => setSuccess("")} aria-label="Dismiss message">
            <X size={17} />
          </button>
        </div>
      )}

      <div className="staff-summary-grid">
        <div className="staff-summary-card">
          <div className="staff-summary-icon staff-icon-blue">
            <Users size={21} />
          </div>
          <div>
            <span>Total Staff</span>
            <h2>{summary.total ?? 0}</h2>
          </div>
        </div>

        <div className="staff-summary-card">
          <div className="staff-summary-icon staff-icon-green">
            <UserCheck size={21} />
          </div>
          <div>
            <span>Active Staff</span>
            <h2>{summary.active ?? 0}</h2>
          </div>
        </div>

        <div className="staff-summary-card">
          <div className="staff-summary-icon staff-icon-orange">
            <UserX size={21} />
          </div>
          <div>
            <span>Inactive Staff</span>
            <h2>{summary.inactive ?? 0}</h2>
          </div>
        </div>
      </div>

      <div className="staff-content-card">
        <div className="staff-toolbar">
          <div className="staff-search">
            <Search size={18} />
            <input
              type="search"
              placeholder="Search by name or email..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            className="staff-status-filter"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            aria-label="Filter staff by status"
          >
            <option value="all">All Staff</option>
            <option value="active">Active Staff</option>
            <option value="inactive">Inactive Staff</option>
          </select>
        </div>

        <div className="staff-table-wrapper">
          <table className="staff-table">
            <thead>
              <tr>
                <th>STAFF MEMBER</th>
                <th>EMAIL ADDRESS</th>
                <th>DATE ADDED</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="staff-empty-state">
                    <LoaderCircle className="staff-spin" size={25} />
                    <span>Loading staff members...</span>
                  </td>
                </tr>
              ) : staff.length === 0 ? (
                <tr>
                  <td colSpan="5" className="staff-empty-state">
                    <Users size={30} />
                    <strong>No staff members found</strong>
                    <span>
                      {search || status !== "all"
                        ? "Try changing your search or filter."
                        : "Add your first staff member to get started."}
                    </span>
                  </td>
                </tr>
              ) : (
                staff.map((member) => {
                  const active = Number(member.is_active) === 1;

                  return (
                    <tr key={member.id}>
                      <td>
                        <div className="staff-member-cell">
                          <div className="staff-avatar">
                            {member.name?.charAt(0)?.toUpperCase() || "S"}
                          </div>
                          <div>
                            <strong>{member.name}</strong>
                            <small>Staff ID: #{member.id}</small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="staff-email-cell">
                          <Mail size={15} />
                          {member.email}
                        </div>
                      </td>

                      <td>
                        <div className="staff-date-cell">
                          <CalendarDays size={15} />
                          {formatDate(member.created_at)}
                        </div>
                      </td>

                      <td>
                        <span
                          className={`staff-status-badge ${
                            active ? "staff-status-active" : "staff-status-inactive"
                          }`}
                        >
                          <span />
                          {active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td>
                        <div className="staff-action-buttons">
                          <button
                            type="button"
                            className="staff-action-edit"
                            onClick={() => openEditForm(member)}
                            title="Edit staff member"
                            aria-label={`Edit ${member.name}`}
                          >
                            <Edit size={16} />
                          </button>

                          <button
                            type="button"
                            className={active
                              ? "staff-action-deactivate"
                              : "staff-action-activate"}
                            onClick={() => toggleStatus(member)}
                            title={active ? "Deactivate account" : "Activate account"}
                            aria-label={`${active ? "Deactivate" : "Activate"} ${member.name}`}
                          >
                            {active
                              ? <UserX size={16} />
                              : <UserCheck size={16} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="staff-table-footer">
          <span>
            Showing {staff.length} staff member{staff.length === 1 ? "" : "s"}
          </span>
          <span>
            <ShieldCheck size={15} />
            Staff accounts are managed by the administrator
          </span>
        </div>
      </div>

      {showForm && (
        <div
          className="staff-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <div className="staff-modal">
            <div className="staff-modal-header">
              <div>
                <span className="admin-eyebrow">
                  {editingStaff ? "UPDATE TEAM MEMBER" : "NEW TEAM MEMBER"}
                </span>
                <h2>
                  {editingStaff ? "Edit Staff Member" : "Add Staff Member"}
                </h2>
                <p>
                  {editingStaff
                    ? "Update staff details or reset their password."
                    : "Create an account for a new staff member."}
                </p>
              </div>

              <button
                type="button"
                className="staff-modal-close"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="staff-form-body">
                <div className="staff-form-group">
                  <label htmlFor="staff-name">Full Name *</label>
                  <input
                    id="staff-name"
                    name="name"
                    type="text"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Enter full name"
                    maxLength={150}
                    required
                  />
                </div>

                <div className="staff-form-group">
                  <label htmlFor="staff-email">Email Address *</label>
                  <input
                    id="staff-email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="name@example.com"
                    maxLength={255}
                    required
                  />
                </div>

                <div className="staff-form-group">
                  <label htmlFor="staff-password">
                    {editingStaff ? "New Password" : "Password *"}
                  </label>

                  <div className="staff-password-wrapper">
                    <input
                      id="staff-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      value={form.password}
                      onChange={handleChange}
                      placeholder={
                        editingStaff
                          ? "Leave blank to keep current password"
                          : "At least 8 characters"
                      }
                      minLength={8}
                      required={!editingStaff}
                      autoComplete="new-password"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>

                  {editingStaff && (
                    <small className="staff-field-hint">
                      Leave blank if you do not want to change the password.
                    </small>
                  )}
                </div>
              </div>

              <div className="staff-modal-footer">
                <button
                  type="button"
                  className="staff-button staff-button-secondary"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="staff-button staff-button-primary"
                  disabled={saving}
                >
                  {saving ? (
                    <LoaderCircle size={17} className="staff-spin" />
                  ) : (
                    <Save size={17} />
                  )}
                  {saving ? "Saving..." : "Save Staff Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
