import pool from "../../db.js";
import { requireAdmin } from "../../lib/adminAuth.js";

export default async function handler(req, res) {
  const admin = requireAdmin(req, res);

  if (!admin) return;

  // GET: Retrieve enquiries
  if (req.method === "GET") {
    try {
      const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
      );

      const search = (url.searchParams.get("search") || "").trim();
      const status = (url.searchParams.get("status") || "all").trim();

      const allowedStatuses = ["new", "read", "replied"];

      let sql = `
        SELECT
          id,
          name,
          email,
          phone,
          subject,
          message,
          status,
          created_at
        FROM contacts
        WHERE 1 = 1
      `;

      const params = [];

      if (allowedStatuses.includes(status)) {
        sql += " AND status = ?";
        params.push(status);
      }

      if (search) {
        sql += `
          AND (
            name LIKE ?
            OR email LIKE ?
            OR subject LIKE ?
          )
        `;

        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm, searchTerm);
      }

      sql += " ORDER BY created_at DESC LIMIT 200";

      const [enquiries] = await pool.execute(sql, params);

      return res.status(200).json({
        success: true,
        total: enquiries.length,
        enquiries
      });

    } catch (error) {
      console.error("Enquiries retrieval error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to retrieve customer enquiries."
      });
    }
  }

  // PATCH: Update enquiry status
  if (req.method === "PATCH") {
    try {
      const { id, status } = req.body || {};

      const allowedStatuses = ["new", "read", "replied"];

      if (!Number.isInteger(Number(id)) || Number(id) < 1) {
        return res.status(400).json({
          success: false,
          message: "A valid enquiry ID is required."
        });
      }

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid enquiry status."
        });
      }

      const [result] = await pool.execute(
        `UPDATE contacts SET status = ? WHERE id = ?`,
        [status, Number(id)]
      );

      if (result.affectedRows === 0) {
        const [existing] = await pool.execute(
          "SELECT id FROM contacts WHERE id = ? LIMIT 1",
          [Number(id)]
        );

        if (existing.length === 0) {
          return res.status(404).json({
            success: false,
            message: "Enquiry not found."
          });
        }
      }

      return res.status(200).json({
        success: true,
        message: "Enquiry status updated successfully.",
        id: Number(id),
        status
      });

    } catch (error) {
      console.error("Enquiry update error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update enquiry status."
      });
    }
  }

  return res.status(405).json({
    success: false,
    message: "Method not allowed."
  });
}