import { useState } from "react";
import {
  NavLink,
  Outlet,
  useNavigate,
} from "react-router-dom";

import {
  LayoutDashboard,
  MessageSquare,
  ClipboardList,
  Users,
  MessagesSquare,
  UserCog,
  FileText,
  LogOut,
  Menu,
  X,
  BriefcaseBusiness,
  ChevronRight,
} from "lucide-react";

import "./AdminLayout.css";

const navigation = [
  {
    title: "OVERVIEW",
    items: [
      {
        name: "Dashboard",
        path: "/admin",
        icon: LayoutDashboard,
        end: true,
      },
    ],
  },
  {
    title: "BUSINESS MANAGEMENT",
    items: [
      {
        name: "Enquiries",
        path: "/admin/enquiries",
        icon: MessageSquare,
      },
      {
        name: "Service Requests",
        path: "/admin/services",
        icon: ClipboardList,
      },
      {
        name: "Customers",
        path: "/admin/customers",
        icon: Users,
      },
      {
        name: "AI Conversations",
        path: "/admin/conversations",
        icon: MessagesSquare,
      },
      {
        name: "Staff Management",
        path: "/admin/users",
        icon: UserCog,
      },
      {
        name: "Invoices",
        path: "/admin/invoices",
        icon: FileText,
      },
    ],
  },
];

export default function AdminLayout() {
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const admin = JSON.parse(
    sessionStorage.getItem("adminUser") || "null"
  );

  async function handleLogout() {
    setLoggingOut(true);

    try {
      await fetch("/api/admin/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      sessionStorage.removeItem("adminUser");
      navigate("/admin/login", { replace: true });
      setLoggingOut(false);
    }
  }

  function closeSidebar() {
    setSidebarOpen(false);
  }

  return (
    <div className="admin-layout">

      {sidebarOpen && (
        <div
          className="admin-sidebar-overlay"
          onClick={closeSidebar}
        />
      )}

      <aside
        className={`admin-sidebar ${
          sidebarOpen ? "admin-sidebar-open" : ""
        }`}
      >
        <div className="admin-sidebar-brand">

          <div className="admin-brand-icon">
            <BriefcaseBusiness size={24} />
          </div>

          <div>
            <h2>BM Integrated</h2>
            <span>TECHNOLOGIES</span>
          </div>

          <button
            className="admin-mobile-close"
            onClick={closeSidebar}
            aria-label="Close navigation"
          >
            <X size={21} />
          </button>

        </div>

        <div className="admin-sidebar-label">
          MANAGEMENT PORTAL
        </div>

        <nav className="admin-navigation">

          {navigation.map((group) => (
            <div
              className="admin-nav-group"
              key={group.title}
            >
              <p className="admin-nav-heading">
                {group.title}
              </p>

              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    onClick={closeSidebar}
                    className={({ isActive }) =>
                      `admin-nav-link ${
                        isActive ? "active" : ""
                      }`
                    }
                  >
                    <Icon size={19} />

                    <span>{item.name}</span>

                    <ChevronRight
                      className="admin-nav-arrow"
                      size={16}
                    />
                  </NavLink>
                );
              })}
            </div>
          ))}

        </nav>

        <div className="admin-sidebar-bottom">

          <div className="admin-profile">
            <div className="admin-avatar">
              {(admin?.name || "A").charAt(0).toUpperCase()}
            </div>

            <div className="admin-profile-info">
              <strong>{admin?.name || "Administrator"}</strong>
              <span>Administrator</span>
            </div>
          </div>

          <button
            className="admin-logout-button"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <LogOut size={18} />
            {loggingOut ? "Signing out..." : "Sign out"}
          </button>

        </div>
      </aside>

      <main className="admin-main">

        <header className="admin-topbar">

          <button
            className="admin-mobile-menu"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={23} />
          </button>

          <div className="admin-topbar-title">
            <span>BUSINESS MANAGEMENT</span>
            <h1>Admin Portal</h1>
          </div>

          <a
            href="/"
            className="admin-view-website"
          >
            View Website
            <ChevronRight size={17} />
          </a>

        </header>

        <div className="admin-content">
          <Outlet />
        </div>

        <footer className="admin-footer">
          © {new Date().getFullYear()} BM Integrated Technologies
          <span>Management Portal</span>
        </footer>

      </main>

    </div>
  );
}