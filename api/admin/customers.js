import pool from "../../db.js";
import { requireAdmin } from "../../lib/adminAuth.js";

export default async function handler(req, res) {
  const admin = requireAdmin(req, res);

  if (!admin) return;

  // GET: Retrieve customers or an individual customer profile
  if (req.method === "GET") {
    try {
      const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
      );

      const id = url.searchParams.get("id");
      const search = (url.searchParams.get("search") || "").trim();

      // Individual customer profile
      if (id !== null) {
        const customerId = Number(id);

        if (!Number.isInteger(customerId) || customerId < 1) {
          return res.status(400).json({
            success: false,
            message: "A valid customer ID is required."
          });
        }

        const [customers] = await pool.execute(
          `SELECT
            id,
            name,
            email,
            phone,
            company,
            created_at
          FROM customers
          WHERE id = ?
          LIMIT 1`,
          [customerId]
        );

        if (customers.length === 0) {
          return res.status(404).json({
            success: false,
            message: "Customer not found."
          });
        }

        const [serviceRequests] = await pool.execute(
          `SELECT
            sr.id,
            sr.service_type,
            sr.subject,
            sr.description,
            sr.status,
            sr.priority,
            sr.created_at,
            sr.updated_at,
            u.name AS assigned_to_name
          FROM service_requests sr
          LEFT JOIN users u ON sr.assigned_to = u.id
          WHERE sr.customer_id = ?
          ORDER BY sr.created_at DESC`,
          [customerId]
        );

        return res.status(200).json({
          success: true,
          customer: customers[0],
          serviceRequests
        });
      }

      // Customer directory
      let sql = `
        SELECT
          c.id,
          c.name,
          c.email,
          c.phone,
          c.company,
          c.created_at,
          COUNT(sr.id) AS total_service_requests
        FROM customers c
        LEFT JOIN service_requests sr
          ON sr.customer_id = c.id
      `;

      const params = [];

      if (search) {
        sql += `
          WHERE (
            c.name LIKE ?
            OR c.email LIKE ?
            OR c.phone LIKE ?
            OR c.company LIKE ?
          )
        `;

        const searchTerm = `%${search}%`;

        params.push(
          searchTerm,
          searchTerm,
          searchTerm,
          searchTerm
        );
      }

      sql += `
        GROUP BY
          c.id,
          c.name,
          c.email,
          c.phone,
          c.company,
          c.created_at
        ORDER BY c.created_at DESC
        LIMIT 200
      `;

      const [customers] = await pool.execute(sql, params);

      return res.status(200).json({
        success: true,
        total: customers.length,
        customers
      });

    } catch (error) {
      console.error("Customer retrieval error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to retrieve customers."
      });
    }
  }

  // POST: Create a customer
  if (req.method === "POST") {
    try {
      const { name, email, phone, company } = req.body || {};

      const customerName = typeof name === "string" ? name.trim() : "";
      const customerEmail = typeof email === "string"
        ? email.trim().toLowerCase()
        : "";

      const customerPhone = typeof phone === "string"
        ? phone.trim()
        : "";

      const customerCompany = typeof company === "string"
        ? company.trim()
        : "";

      if (!customerName || !customerEmail) {
        return res.status(400).json({
          success: false,
          message: "Customer name and email are required."
        });
      }

      if (customerName.length > 150 ||
          customerEmail.length > 255 ||
          customerPhone.length > 30 ||
          customerCompany.length > 150) {
        return res.status(400).json({
          success: false,
          message: "One or more customer fields exceed the allowed length."
        });
      }

      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(customerEmail)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address."
        });
      }

      const [result] = await pool.execute(
        `INSERT INTO customers
          (name, email, phone, company)
         VALUES (?, ?, ?, ?)`,
        [
          customerName,
          customerEmail,
          customerPhone || null,
          customerCompany || null
        ]
      );

      return res.status(201).json({
        success: true,
        message: "Customer created successfully.",
        customer: {
          id: result.insertId,
          name: customerName,
          email: customerEmail,
          phone: customerPhone || null,
          company: customerCompany || null
        }
      });

    } catch (error) {
      console.error("Customer creation error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to create customer."
      });
    }
  }

  // PATCH: Update an existing customer
  if (req.method === "PATCH") {
    try {
      const { id, name, email, phone, company } = req.body || {};

      const customerId = Number(id);

      if (!Number.isInteger(customerId) || customerId < 1) {
        return res.status(400).json({
          success: false,
          message: "A valid customer ID is required."
        });
      }

      const customerName = typeof name === "string" ? name.trim() : "";
      const customerEmail = typeof email === "string"
        ? email.trim().toLowerCase()
        : "";

      const customerPhone = typeof phone === "string"
        ? phone.trim()
        : "";

      const customerCompany = typeof company === "string"
        ? company.trim()
        : "";

      if (!customerName || !customerEmail) {
        return res.status(400).json({
          success: false,
          message: "Customer name and email are required."
        });
      }

      if (customerName.length > 150 ||
          customerEmail.length > 255 ||
          customerPhone.length > 30 ||
          customerCompany.length > 150) {
        return res.status(400).json({
          success: false,
          message: "One or more customer fields exceed the allowed length."
        });
      }

      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(customerEmail)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address."
        });
      }

      const [result] = await pool.execute(
        `UPDATE customers
         SET name = ?, email = ?, phone = ?, company = ?
         WHERE id = ?`,
        [
          customerName,
          customerEmail,
          customerPhone || null,
          customerCompany || null,
          customerId
        ]
      );

      if (result.affectedRows === 0) {
        const [existing] = await pool.execute(
          "SELECT id FROM customers WHERE id = ? LIMIT 1",
          [customerId]
        );

        if (existing.length === 0) {
          return res.status(404).json({
            success: false,
            message: "Customer not found."
          });
        }
      }

      return res.status(200).json({
        success: true,
        message: "Customer updated successfully."
      });

    } catch (error) {
      console.error("Customer update error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update customer."
      });
    }
  }

  return res.status(405).json({
    success: false,
    message: "Method not allowed."
  });
}
