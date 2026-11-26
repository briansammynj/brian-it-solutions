import { useEffect, useState } from "react";

import {
  Users,
  MessageSquare,
  ClipboardList,
  Bot,
  TrendingUp,
  Clock,
  CheckCircle,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import "./AdminDashboard.css";

const initialStats = {
  totalCustomers: 0,
  newEnquiries: 0,
  totalServiceRequests: 0,
  totalConversations: 0,
  pendingEnquiries: 0,
  openServiceRequests: 0,
  completedRequests: 0,
  totalStaff: 0,
};

// Fetch dashboard data
async function fetchDashboard() {
  const response = await fetch("/api/admin/dashboard", {
    method: "GET",
    credentials: "include",
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "Unable to load dashboard."
    );
  }

  return data.stats;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(initialStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Initial dashboard loading
  useEffect(() => {
    let ignore = false;

    fetchDashboard()
      .then((data) => {
        if (!ignore) {
          setStats({
            ...initialStats,
            ...data,
          });
          setError("");
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err.message || "Something went wrong.");
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  // Manual refresh
  const handleRefresh = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await fetchDashboard();

      setStats({
        ...initialStats,
        ...data,
      });
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const cards = [
    {
      title: "Total Customers",
      value: stats.totalCustomers,
      icon: Users,
      color: "blue",
    },
    {
      title: "New Enquiries",
      value: stats.newEnquiries,
      icon: MessageSquare,
      color: "purple",
    },
    {
      title: "Service Requests",
      value: stats.totalServiceRequests,
      icon: ClipboardList,
      color: "orange",
    },
    {
      title: "AI Conversations",
      value: stats.totalConversations,
      icon: Bot,
      color: "green",
    },
  ];

  return (
    <div className="admin-dashboard">

      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">OVERVIEW</p>
          <h1>Dashboard</h1>
          <p>
            Welcome to your business administration portal.
          </p>
        </div>

        <div className="admin-date">
          {new Date().toLocaleDateString("en-KE", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </div>
      </div>

      {error && (
        <div className="admin-error">
          <AlertCircle size={18} />
          <span>{error}</span>

          <button onClick={handleRefresh}>
            Try again
          </button>
        </div>
      )}

      <div className="admin-stats-grid">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div className="admin-stat-card" key={card.title}>
              <div className={`admin-stat-icon ${card.color}`}>
                <Icon size={23} />
              </div>

              <div>
                <p>{card.title}</p>

                <h2>
                  {loading ? "..." : card.value}
                </h2>
              </div>
            </div>
          );
        })}
      </div>

      <div className="admin-dashboard-grid">

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Business Activity</h2>
              <p>
                An overview of your current business operations.
              </p>
            </div>

            <TrendingUp size={21} />
          </div>

          <div className="admin-empty-state">
            <ClipboardList size={34} />

            <h3>Business overview</h3>

            <p>
              Your dashboard is now connected to the business
              database. As customers submit enquiries and
              service requests, your statistics will update.
            </p>
          </div>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Quick Overview</h2>
              <p>Important business indicators.</p>
            </div>
          </div>

          <div className="admin-overview-item">
            <Clock size={20} />
            <span>Pending enquiries</span>
            <strong>
              {loading ? "..." : stats.pendingEnquiries}
            </strong>
          </div>

          <div className="admin-overview-item">
            <AlertCircle size={20} />
            <span>Open service requests</span>
            <strong>
              {loading ? "..." : stats.openServiceRequests}
            </strong>
          </div>

          <div className="admin-overview-item">
            <CheckCircle size={20} />
            <span>Completed requests</span>
            <strong>
              {loading ? "..." : stats.completedRequests}
            </strong>
          </div>

          <div className="admin-overview-item">
            <Users size={20} />
            <span>Total staff</span>
            <strong>
              {loading ? "..." : stats.totalStaff}
            </strong>
          </div>

        </section>

      </div>

      <button
        className="admin-refresh-button"
        onClick={handleRefresh}
        disabled={loading}
      >
        <RefreshCw size={16} />
        {loading ? "Refreshing..." : "Refresh statistics"}
      </button>

    </div>
  );
}