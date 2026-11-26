import pool from "../../db.js";
import { requireAdmin } from "../../lib/adminAuth.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed."
    });
  }

  const admin = requireAdmin(req, res);

  if (!admin) return;

  try {
    const [rows] = await pool.execute(`
      SELECT
        (SELECT COUNT(*) FROM customers) AS totalCustomers,

        (SELECT COUNT(*) FROM contacts
          WHERE status = 'new') AS newEnquiries,

        (SELECT COUNT(*) FROM contacts
        WHERE status IN ('new', 'read')) AS pendingEnquiries,

        (SELECT COUNT(*) FROM service_requests)
          AS totalServiceRequests,

        (SELECT COUNT(*) FROM service_requests
          WHERE status IN ('pending', 'in_progress'))
          AS openServiceRequests,

        (SELECT COUNT(*) FROM service_requests
          WHERE status = 'completed')
          AS completedRequests,

        (SELECT COUNT(*) FROM chat_conversations)
          AS totalConversations,

        (SELECT COUNT(*) FROM users
          WHERE role = 'staff') AS totalStaff
    `);

    return res.status(200).json({
      success: true,
      stats: rows[0]
    });

  } catch (error) {
    console.error("Dashboard statistics error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load dashboard statistics."
    });
  }
}