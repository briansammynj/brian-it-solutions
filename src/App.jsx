import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";

import {
  AnimatePresence,
  motion,
} from "framer-motion";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import WhatsAppButton from "./components/WhatsAppButton";
import AIAssistant from "./components/AIAssistant";
import ScrollToTop from "./components/ScrollToTop";

import Home from "./pages/Home";
import Services from "./pages/Services";
import Solutions from "./pages/Solutions";
import About from "./pages/About";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";

import AdminLogin from "./admin/AdminLogin";
import AdminAuthGuard from "./admin/AdminAuthGuard";
import AdminLayout from "./admin/AdminLayout";
import AdminDashboard from "./admin/AdminDashboard";
import AdminEnquiries from "./admin/AdminEnquiries";
import AdminCustomers from "./admin/AdminCustomers";
import AdminServices from "./admin/AdminServices";
import AdminUsers from "./admin/AdminUsers";
import AdminInvoices from "./admin/AdminInvoices";

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence initial={false} mode="wait">
      <motion.main
        key={location.pathname}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        onAnimationStart={() => window.scrollTo(0, 0)}
        transition={{
          duration: 0.3,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        <Routes location={location}>
          <Route path="/" element={<Home />} />
          <Route path="/services" element={<Services />} />
          <Route path="/solutions" element={<Solutions />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </motion.main>
    </AnimatePresence>
  );
}

function AdminPlaceholder() {
  const location = useLocation();

  const titles = {
    "/admin/enquiries": "Customer Enquiries",
    "/admin/services": "Service Requests",
    "/admin/customers": "Customers",
    "/admin/conversations": "AI Conversations",
    "/admin/users": "Staff Management",
    "/admin/invoices": "Invoices",
  };

  const title = titles[location.pathname] || "Admin Section";

  return (
    <div className="admin-dashboard">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">BUSINESS MANAGEMENT</p>
          <h1>{title}</h1>
          <p>This section is being prepared.</p>
        </div>
      </div>
    </div>
  );
}

function AdminRoutes() {
  return (
    <Routes>
      <Route path="/admin/login" element={<AdminLogin />} />

      <Route
        path="/admin"
        element={
          <AdminAuthGuard>
            <AdminLayout />
          </AdminAuthGuard>
        }
      >
       <Route index element={<AdminDashboard />} />

        <Route
        path="enquiries"
        element={<AdminEnquiries />}
      />

      <Route path="customers" element={<AdminCustomers />} />

      <Route
        path="services"
        element={<AdminServices />}
      />

      <Route
      path="users"
      element={<AdminUsers />}
    />

        <Route
        path="invoices"
        element={<AdminInvoices />}
      />

      <Route path="*" element={<AdminPlaceholder />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function AppContent() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/admin");

  return (
    <>
      <ScrollToTop />

      {!isAdmin && <Navbar />}

      {isAdmin ? <AdminRoutes /> : <AnimatedRoutes />}

      {!isAdmin && (
        <>
          <Footer />
          <WhatsAppButton />
          <AIAssistant />
        </>
      )}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;
