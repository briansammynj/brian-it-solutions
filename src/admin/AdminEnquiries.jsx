import { useCallback, useEffect, useState } from "react";

import {
  Search,
  RefreshCw,
  MessageSquare,
  Mail,
  Phone,
  CalendarDays,
  X,
  Eye,
  Inbox,
  LoaderCircle,
  AlertCircle,
  Save,
  CheckCircle,
} from "lucide-react";

import "./AdminEnquiries.css";

export default function AdminEnquiries() {
  const [enquiries, setEnquiries] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [editStatus, setEditStatus] = useState("new");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);

  const fetchEnquiries = useCallback(async () => {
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
        `/api/admin/enquiries?${params.toString()}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve enquiries."
        );
      }

      setEnquiries(data.enquiries || []);

      setSelectedEnquiry((current) => {
        if (!current) return null;

        return (
          data.enquiries?.find(
            (item) => item.id === current.id
          ) || null
        );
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
      fetchEnquiries();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchEnquiries]);

  function formatDate(date) {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleString("en-KE", {
      dateStyle: "medium",
      timeStyle: "short",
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
    fetchEnquiries();
  }

  function openEnquiry(enquiry) {
    setSelectedEnquiry(enquiry);
    setEditStatus(enquiry.status);
    setError("");
    setSuccess("");
  }

  async function handleSaveStatus() {
    if (!selectedEnquiry) return;

    try {
      setSavingStatus(true);
      setError("");
      setSuccess("");

      const response = await fetch("/api/admin/enquiries", {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: selectedEnquiry.id,
          status: editStatus,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update enquiry status."
        );
      }

      setSuccess("Enquiry status updated successfully.");

      await fetchEnquiries();

    } catch (err) {
      setError(err.message);
    } finally {
      setSavingStatus(false);
    }
  }

  return (
    <div className="admin-dashboard enquiries-page">

      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">
            BUSINESS MANAGEMENT
          </p>

          <h1>Customer Enquiries</h1>

          <p>
            Manage and respond to enquiries submitted through
            your website.
          </p>
        </div>

        <button
          className="enquiries-refresh-button"
          onClick={handleRefresh}
          disabled={refreshing}
        >
          <RefreshCw
            size={16}
            className={refreshing ? "enquiries-spinning" : ""}
          />
          Refresh
        </button>
      </div>

      <div className="enquiries-summary">
        <div className="enquiries-summary-icon">
          <MessageSquare size={23} />
        </div>

        <div>
          <span>Total enquiries displayed</span>
          <h2>{enquiries.length}</h2>
        </div>
      </div>

      <div className="enquiries-toolbar">

        <div className="enquiries-search">
          <Search size={19} />

          <input
            type="text"
            placeholder="Search name, email or subject..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="enquiries-filter">
          <label htmlFor="enquiry-status">
            Filter status
          </label>

          <select
            id="enquiry-status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="all">All enquiries</option>
            <option value="new">New</option>
            <option value="read">Read</option>
            <option value="replied">Replied</option>
          </select>
        </div>

      </div>

      {error && (
        <div className="enquiries-error">
          <AlertCircle size={19} />
          {error}
        </div>
      )}

      {success && !selectedEnquiry && (
        <div className="enquiries-success">
          <CheckCircle size={19} />
          {success}
        </div>
      )}

      <div className="enquiries-table-panel">

        <div className="enquiries-table-heading">
          <div>
            <h2>All Enquiries</h2>
            <p>Website contact form submissions</p>
          </div>

          <span className="enquiries-count">
            {enquiries.length} records
          </span>
        </div>

        {loading ? (
          <div className="enquiries-state">
            <LoaderCircle
              size={35}
              className="enquiries-spinning"
            />
            <p>Loading enquiries...</p>
          </div>
        ) : enquiries.length === 0 ? (
          <div className="enquiries-state">
            <Inbox size={42} />
            <h3>No enquiries found</h3>
            <p>
              New customer submissions will appear here.
            </p>
          </div>
        ) : (
          <div className="enquiries-table-wrapper">

            <table className="enquiries-table">

              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Subject</th>
                  <th>Date received</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {enquiries.map((enquiry) => (
                  <tr key={enquiry.id}>

                    <td>
                      <div className="enquiry-customer">
                        <div className="enquiry-avatar">
                          {getInitials(enquiry.name)}
                        </div>

                        <div>
                          <strong>{enquiry.name}</strong>
                          <span>{enquiry.email}</span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="enquiry-subject">
                        {enquiry.subject || "General enquiry"}
                      </span>
                    </td>

                    <td>
                      <span className="enquiry-date">
                        {formatDate(enquiry.created_at)}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`enquiry-status ${enquiry.status}`}
                      >
                        {enquiry.status}
                      </span>
                    </td>

                    <td>
                      <button
                        className="enquiry-view-button"
                        onClick={() => openEnquiry(enquiry)}
                      >
                        <Eye size={16} />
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

      {selectedEnquiry && (
        <div
          className="enquiry-modal-overlay"
          onClick={() => setSelectedEnquiry(null)}
        >
          <div
            className="enquiry-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="enquiry-modal-heading">
              <div>
                <p className="admin-eyebrow">
                  CUSTOMER ENQUIRY
                </p>
                <h2>Enquiry Details</h2>
              </div>

              <button
                onClick={() => setSelectedEnquiry(null)}
                aria-label="Close enquiry details"
              >
                <X size={21} />
              </button>
            </div>

            <div className="enquiry-modal-customer">
              <div className="enquiry-avatar large">
                {getInitials(selectedEnquiry.name)}
              </div>

              <div>
                <h3>{selectedEnquiry.name}</h3>
                <span>Customer</span>
              </div>
            </div>

            <div className="enquiry-detail-list">

              <div>
                <Mail size={18} />
                <span>{selectedEnquiry.email}</span>
              </div>

              {selectedEnquiry.phone && (
                <div>
                  <Phone size={18} />
                  <span>{selectedEnquiry.phone}</span>
                </div>
              )}

              <div>
                <CalendarDays size={18} />
                <span>
                  {formatDate(selectedEnquiry.created_at)}
                </span>
              </div>

            </div>

            <div className="enquiry-message-section">
              <label>Subject</label>
              <h3>
                {selectedEnquiry.subject || "General enquiry"}
              </h3>

              <label>Message</label>
              <p>{selectedEnquiry.message}</p>
            </div>

            <div className="enquiry-status-editor">
              <label htmlFor="edit-enquiry-status">
                Update enquiry status
              </label>

              <select
                id="edit-enquiry-status"
                value={editStatus}
                onChange={(event) => {
                  setEditStatus(event.target.value);
                  setSuccess("");
                }}
                disabled={savingStatus}
              >
                <option value="new">New</option>
                <option value="read">Read</option>
                <option value="replied">Replied</option>
              </select>
            </div>

            {error && (
              <div className="enquiries-error">
                <AlertCircle size={18} />
                {error}
              </div>
            )}

            {success && (
              <div className="enquiries-success">
                <CheckCircle size={18} />
                {success}
              </div>
            )}

            <div className="enquiry-modal-footer">
              <span
                className={`enquiry-status ${selectedEnquiry.status}`}
              >
                {selectedEnquiry.status}
              </span>

              <div>
                <button
                  onClick={() => setSelectedEnquiry(null)}
                  disabled={savingStatus}
                >
                  Close
                </button>

                <button
                  className="enquiry-save-button"
                  onClick={handleSaveStatus}
                  disabled={
                    savingStatus ||
                    editStatus === selectedEnquiry.status
                  }
                >
                  {savingStatus ? (
                    <LoaderCircle
                      size={16}
                      className="enquiries-spinning"
                    />
                  ) : (
                    <Save size={16} />
                  )}
                  {savingStatus ? "Saving..." : "Save Status"}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}