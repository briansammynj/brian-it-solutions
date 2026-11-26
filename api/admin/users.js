import pool from "../../db.js";
import bcrypt from "bcryptjs";
import { requireAdmin } from "../../lib/adminAuth.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function validActive(value) {
  return value === true || value === 1 || value === "1" ||
    value === false || value === 0 || value === "0";
}

function activeValue(value) {
  return value === true || value === 1 || value === "1" ? 1 : 0;
}

export default async function handler(req, res) {
  const admin = requireAdmin(req, res);

  if (!admin) return;

  // GET: Retrieve staff directory
  if (req.method === "GET") {
    try {
      const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
      );

      const search = (url.searchParams.get("search") || "").trim();
      const status = (url.searchParams.get("status") || "all").trim();

      let sql = `
        SELECT
          id,
          name,
          email,
          is_active,
          created_at,
          updated_at
        FROM users
        WHERE role = 'staff'
      `;

      const params = [];

      if (search) {
        sql += ` AND (name LIKE ? OR email LIKE ?)`;
        const term = `%${search}%`;
        params.push(term, term);
      }

      if (status === "active") {
        sql += " AND is_active = 1";
      } else if (status === "inactive") {
        sql += " AND is_active = 0";
      }

      sql += " ORDER BY created_at DESC LIMIT 200";

      const [staff] = await pool.execute(sql, params);

      const [summary] = await pool.execute(`
       SELECT
        COUNT(*) AS total,
        COALESCE(SUM(is_active = 1), 0) AS active,
        COALESCE(SUM(is_active = 0), 0) AS inactive
      FROM users
      WHERE role = 'staff'
      `);

      return res.status(200).json({
        success: true,
        staff,
        summary: summary[0]
      });

    } catch (error) {
      console.error("Staff retrieval error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to retrieve staff members."
      });
    }
  }

  // POST: Create a staff account
  if (req.method === "POST") {
    try {
      const { name, email, password } = req.body || {};

      const staffName = typeof name === "string" ? name.trim() : "";
      const staffEmail = typeof email === "string"
        ? email.trim().toLowerCase()
        : "";

      if (!staffName || !staffEmail || typeof password !== "string") {
        return res.status(400).json({
          success: false,
          message: "Name, email and password are required."
        });
      }

      if (
        staffName.length > 150 ||
        staffEmail.length > 255 ||
        !EMAIL_PATTERN.test(staffEmail)
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid staff details."
        });
      }

      if (password.length < 8) {
        return res.status(400).json({
          success: false,
          message: "Password must contain at least 8 characters."
        });
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const [result] = await pool.execute(
        `INSERT INTO users
          (name, email, password_hash, role, is_active)
         VALUES (?, ?, ?, 'staff', 1)`,
        [staffName, staffEmail, passwordHash]
      );

      return res.status(201).json({
        success: true,
        message: "Staff member created successfully.",
        staff: {
          id: result.insertId,
          name: staffName,
          email: staffEmail,
          is_active: 1
        }
      });

    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
          success: false,
          message: "A user with this email address already exists."
        });
      }

      console.error("Staff creation error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to create staff member."
      });
    }
  }

  // PATCH: Update staff details, password or account status
  if (req.method === "PATCH") {
    try {
     const {
      id,
      name,
      email,
      password,
      is_active,
      confirmDeactivation
    } = req.body || {};

      const staffId = validId(id);

      if (!staffId) {
        return res.status(400).json({
          success: false,
          message: "A valid staff ID is required."
        });
      }

      const [existing] = await pool.execute(
      `SELECT id, is_active FROM users
      WHERE id = ? AND role = 'staff'
      LIMIT 1`,
      [staffId]
    );

      if (existing.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Staff member not found."
        });
      }

      const updates = [];
      const params = [];

      if (name !== undefined) {
        const staffName = typeof name === "string" ? name.trim() : "";

        if (!staffName || staffName.length > 150) {
          return res.status(400).json({
            success: false,
            message: "Please provide a valid staff name."
          });
        }

        updates.push("name = ?");
        params.push(staffName);
      }

      if (email !== undefined) {
        const staffEmail = typeof email === "string"
          ? email.trim().toLowerCase()
          : "";

        if (
          !staffEmail ||
          staffEmail.length > 255 ||
          !EMAIL_PATTERN.test(staffEmail)
        ) {
          return res.status(400).json({
            success: false,
            message: "Please provide a valid email address."
          });
        }

        updates.push("email = ?");
        params.push(staffEmail);
      }

      if (password !== undefined) {
        if (typeof password !== "string" || password.length < 8) {
          return res.status(400).json({
            success: false,
            message: "Password must contain at least 8 characters."
          });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        updates.push("password_hash = ?");
        params.push(passwordHash);
      }

      if (is_active !== undefined) {
  if (!validActive(is_active)) {
    return res.status(400).json({
      success: false,
      message: "Invalid account status."
    });
  }

  const newStatus = activeValue(is_active);
  const currentlyActive = Number(existing[0].is_active) === 1;

  // Check outstanding work before deactivation.
  if (currentlyActive && newStatus === 0) {
    const [outstanding] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM service_requests
       WHERE assigned_to = ?
         AND status IN ('pending', 'in_progress')`,
      [staffId]
    );

    const outstandingCount = Number(outstanding[0].total);

    if (outstandingCount > 0 && confirmDeactivation !== true) {
      return res.status(409).json({
        success: false,
        confirmationRequired: true,
        outstandingCount,
        message: `This staff member has ${outstandingCount} outstanding service request(s).`
      });
    }
  }

  updates.push("is_active = ?");
  params.push(newStatus);
}

      if (updates.length === 0) {
        return res.status(400).json({
          success: false,
          message: "No valid changes were provided."
        });
      }

      params.push(staffId);

      await pool.execute(
        `UPDATE users
         SET ${updates.join(", ")}
         WHERE id = ? AND role = 'staff'`,
        params
      );

      const [updated] = await pool.execute(
        `SELECT id, name, email, is_active, created_at, updated_at
         FROM users
         WHERE id = ? AND role = 'staff'
         LIMIT 1`,
        [staffId]
      );

      return res.status(200).json({
        success: true,
        message: "Staff member updated successfully.",
        staff: updated[0]
      });

    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
          success: false,
          message: "A user with this email address already exists."
        });
      }

      console.error("Staff update error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update staff member."
      });
    }
  }

  return res.status(405).json({
    success: false,
    message: "Method not allowed."
  });
}
