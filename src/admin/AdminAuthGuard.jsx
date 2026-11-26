import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";

export default function AdminAuthGuard({ children }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    async function verifySession() {
      try {
        const response = await fetch("/api/admin/me", {
          method: "GET",
          credentials: "include"
        });

        if (!response.ok) {
          throw new Error("Authentication required");
        }

        const data = await response.json();

        if (active) {
            setAuthenticated(data.success === true);

            if (data.success && data.user) {
                sessionStorage.setItem(
                "adminUser",
                JSON.stringify(data.user)
                );
            } else {
                sessionStorage.removeItem("adminUser");
            }
            }
      } catch {
        if (active) {
            setAuthenticated(false);
            sessionStorage.removeItem("adminUser");
            }
        }    finally {
        if (active) {
          setChecking(false);
        }
      }
    }

    verifySession();

    return () => {
      active = false;
    };
  }, []);

  if (checking) {
    return (
      <div className="admin-loading">
        <div className="admin-spinner"></div>
        <p>Verifying administrator access...</p>
      </div>
    );
  }

  if (!authenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}