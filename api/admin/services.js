import pool from "../../db.js";
import { requireAdmin } from "../../lib/adminAuth.js";

const VALID_STATUSES = [
  "pending",
  "in_progress",
  "completed",
  "cancelled"
];

const VALID_PRIORITIES = [
  "low",
  "medium",
  "high",
  "urgent"
];

function validId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function validateCustomer(customerId) {
  if (!customerId) return true;

  const [rows] = await pool.execute(
    "SELECT id FROM customers WHERE id = ? LIMIT 1",
    [customerId]
  );

  return rows.length > 0;
}

async function validateStaff(staffId) {
  if (!staffId) return true;

  const [rows] = await pool.execute(
    `SELECT id FROM users
     WHERE id = ?
       AND role = 'staff'
       AND is_active = 1
     LIMIT 1`,
    [staffId]
  );

  return rows.length > 0;
}

export default async function handler(req, res) {
  const admin = requireAdmin(req, res);

  if (!admin) return;

  // GET: Retrieve requests, filters, staff and customers
  if (req.method === "GET") {
    try {
      const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
      );

      const id = url.searchParams.get("id");
      const search = (url.searchParams.get("search") || "").trim();
      const status = url.searchParams.get("status") || "all";
      const priority = url.searchParams.get("priority") || "all";
      const assignedTo = url.searchParams.get("assigned_to") || "all";

      // Individual request details
      if (id !== null) {
        const requestId = validId(id);

        if (!requestId) {
          return res.status(400).json({
            success: false,
            message: "A valid request ID is required."
          });
        }

        const [requests] = await pool.execute(
          `SELECT
            sr.id,
            sr.customer_id,
            sr.assigned_to,
            sr.service_type,
            sr.subject,
            sr.description,
            sr.status,
            sr.priority,
            sr.created_at,
            sr.updated_at,
            c.name AS customer_name,
            c.email AS customer_email,
            c.phone AS customer_phone,
            c.company AS customer_company,
            u.name AS assigned_to_name,
            u.email AS assigned_to_email
          FROM service_requests sr
          LEFT JOIN customers c ON sr.customer_id = c.id
          LEFT JOIN users u ON sr.assigned_to = u.id
          WHERE sr.id = ?
          LIMIT 1`,
          [requestId]
        );

        if (requests.length === 0) {
          return res.status(404).json({
            success: false,
            message: "Service request not found."
          });
        }

        return res.status(200).json({
          success: true,
          request: requests[0]
        });
      }

      if (status !== "all" && !VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid status filter."
        });
      }

      if (priority !== "all" && !VALID_PRIORITIES.includes(priority)) {
        return res.status(400).json({
          success: false,
          message: "Invalid priority filter."
        });
      }

      const conditions = [];
      const params = [];

      if (status !== "all") {
        conditions.push("sr.status = ?");
        params.push(status);
      }

      if (priority !== "all") {
        conditions.push("sr.priority = ?");
        params.push(priority);
      }

      if (assignedTo !== "all") {
        if (assignedTo === "unassigned") {
          conditions.push("sr.assigned_to IS NULL");
        } else {
          const staffId = validId(assignedTo);

          if (!staffId) {
            return res.status(400).json({
              success: false,
              message: "Invalid staff filter."
            });
          }

          conditions.push("sr.assigned_to = ?");
          params.push(staffId);
        }
      }

      if (search) {
        conditions.push(`(
          sr.subject LIKE ?
          OR sr.service_type LIKE ?
          OR sr.description LIKE ?
          OR c.name LIKE ?
          OR c.email LIKE ?
          OR u.name LIKE ?
        )`);

        const term = `%${search}%`;

        params.push(
          term, term, term, term, term, term
        );
      }

      let sql = `
        SELECT
          sr.id,
          sr.customer_id,
          sr.assigned_to,
          sr.service_type,
          sr.subject,
          sr.description,
          sr.status,
          sr.priority,
          sr.created_at,
          sr.updated_at,
          c.name AS customer_name,
          c.email AS customer_email,
          u.name AS assigned_to_name
        FROM service_requests sr
        LEFT JOIN customers c ON sr.customer_id = c.id
        LEFT JOIN users u ON sr.assigned_to = u.id
      `;

      if (conditions.length > 0) {
        sql += " WHERE " + conditions.join(" AND ");
      }

      sql += " ORDER BY sr.created_at DESC LIMIT 200";

      const [requests] = await pool.execute(sql, params);



      const [customers] = await pool.execute(
        `SELECT id, name, email, phone, company
         FROM customers
         ORDER BY name ASC
         LIMIT 500`
      );
      const [staff] = await pool.execute(
  `SELECT id, name, email
   FROM users
   WHERE role = 'staff'
     AND is_active = 1
   ORDER BY name ASC`
);
      const [summary] = await pool.execute(
        `SELECT
          COUNT(*) AS total,
          SUM(status = 'pending') AS pending,
          SUM(status = 'in_progress') AS in_progress,
          SUM(status = 'completed') AS completed,
          SUM(status = 'cancelled') AS cancelled,
          SUM(priority = 'urgent') AS urgent,
          SUM(assigned_to IS NULL) AS unassigned
         FROM service_requests`
      );

      return res.status(200).json({
        success: true,
        requests,
        staff,
        customers,
        summary: summary[0]
      });

    } catch (error) {
      console.error("Service request retrieval error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to retrieve service requests."
      });
    }
  }

  // POST: Create a service request
  if (req.method === "POST") {
    try {
      const {
        customer_id,
        assigned_to,
        service_type,
        subject,
        description,
        priority
      } = req.body || {};

      const serviceType = typeof service_type === "string"
        ? service_type.trim()
        : "";

      const requestSubject = typeof subject === "string"
        ? subject.trim()
        : "";

      const requestDescription = typeof description === "string"
        ? description.trim()
        : "";

      const customerId = customer_id ? validId(customer_id) : null;
      const staffId = assigned_to ? validId(assigned_to) : null;
      const requestPriority = priority || "medium";

      if (!serviceType || !requestSubject) {
        return res.status(400).json({
          success: false,
          message: "Service type and subject are required."
        });
      }

      if (
        serviceType.length > 100 ||
        requestSubject.length > 255
      ) {
        return res.status(400).json({
          success: false,
          message: "Service type or subject exceeds the allowed length."
        });
      }

      if (customer_id && !customerId) {
        return res.status(400).json({
          success: false,
          message: "Invalid customer ID."
        });
      }

      if (assigned_to && !staffId) {
        return res.status(400).json({
          success: false,
          message: "Invalid staff ID."
        });
      }

      if (!VALID_PRIORITIES.includes(requestPriority)) {
        return res.status(400).json({
          success: false,
          message: "Invalid priority."
        });
      }

      if (!(await validateCustomer(customerId))) {
        return res.status(404).json({
          success: false,
          message: "Customer not found."
        });
      }

      if (!(await validateStaff(staffId))) {
        return res.status(400).json({
          success: false,
          message: "Selected staff member does not exist."
        });
      }

      const [result] = await pool.execute(
        `INSERT INTO service_requests
          (
            customer_id,
            assigned_to,
            service_type,
            subject,
            description,
            priority
          )
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          customerId,
          staffId,
          serviceType,
          requestSubject,
          requestDescription || null,
          requestPriority
        ]
      );

      return res.status(201).json({
        success: true,
        message: "Service request created successfully.",
        requestId: result.insertId
      });

    } catch (error) {
      console.error("Service request creation error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to create service request."
      });
    }
  }

  // PATCH: Update request status, priority or assignment
  if (req.method === "PATCH") {
    try {
      const {
      status,
      priority,
      assigned_to
    } = req.body || {};

    const requestId = validId(req.query?.id || req.body?.id);

      if (!requestId) {
        return res.status(400).json({
          success: false,
          message: "A valid request ID is required."
        });
      }

      const fields = [];
      const params = [];

      if (status !== undefined) {
        if (!VALID_STATUSES.includes(status)) {
          return res.status(400).json({
            success: false,
            message: "Invalid request status."
          });
        }

        fields.push("status = ?");
        params.push(status);
      }

      if (priority !== undefined) {
        if (!VALID_PRIORITIES.includes(priority)) {
          return res.status(400).json({
            success: false,
            message: "Invalid request priority."
          });
        }

        fields.push("priority = ?");
        params.push(priority);
      }

      if (assigned_to !== undefined) {
        const staffId = assigned_to === null || assigned_to === ""
          ? null
          : validId(assigned_to);

        if (assigned_to !== null && assigned_to !== "" && !staffId) {
          return res.status(400).json({
            success: false,
            message: "Invalid staff ID."
          });
        }

        if (!(await validateStaff(staffId))) {
          return res.status(400).json({
            success: false,
            message: "Selected staff member does not exist."
          });
        }

        fields.push("assigned_to = ?");
        params.push(staffId);
      }

      if (fields.length === 0) {
        return res.status(400).json({
          success: false,
          message: "No valid fields were provided for updating."
        });
      }

      params.push(requestId);

      const [result] = await pool.execute(
        `UPDATE service_requests
         SET ${fields.join(", ")}
         WHERE id = ?`,
        params
      );

      if (result.affectedRows === 0) {
        const [existing] = await pool.execute(
          "SELECT id FROM service_requests WHERE id = ? LIMIT 1",
          [requestId]
        );

        if (existing.length === 0) {
          return res.status(404).json({
            success: false,
            message: "Service request not found."
          });
        }
      }

      return res.status(200).json({
        success: true,
        message: "Service request updated successfully."
      });

    } catch (error) {
      console.error("Service request update error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update service request."
      });
    }
  }

  return res.status(405).json({
    success: false,
    message: "Method not allowed."
  });
}
