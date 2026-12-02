import pool from "../../db.js";
import { requireAdmin } from "../../lib/adminAuth.js";

function validId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Convert monetary values into integer cents.
// This avoids floating-point calculation errors.
function moneyToCents(value) {
  const amount = String(value ?? "").trim();

  if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
    return null;
  }

  const [whole, fraction = ""] = amount.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));

  return Number.isSafeInteger(cents) ? cents : null;
}

function centsToMoney(cents) {
  return (cents / 100).toFixed(2);
}

function quantityToHundredths(value) {
  const quantity = String(value ?? "").trim();

  if (!/^\d+(\.\d{1,2})?$/.test(quantity)) {
    return null;
  }

  const [whole, fraction = ""] = quantity.split(".");
  const result =
    Number(whole) * 100 + Number(fraction.padEnd(2, "0"));

  return Number.isSafeInteger(result) && result > 0
    ? result
    : null;
}

function validDate(value, required = false) {
  if (!value) return required ? null : null;

  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : null;
}

function validItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    return null;
  }

  const result = [];
  let subtotalCents = 0;

  for (const item of items) {
    const description =
      typeof item.description === "string"
        ? item.description.trim()
        : "";

    const quantityHundredths =
      quantityToHundredths(item.quantity ?? "1");

    const unitPriceCents = moneyToCents(item.unit_price);

    if (
      !description ||
      description.length > 500 ||
      quantityHundredths === null ||
      unitPriceCents === null
    ) {
      return null;
    }

    // Round the line amount to the nearest cent.
    const lineTotalCents = Math.round(
      (quantityHundredths * unitPriceCents) / 100
    );

    if (
      !Number.isSafeInteger(lineTotalCents) ||
      lineTotalCents < 0
    ) {
      return null;
    }

    subtotalCents += lineTotalCents;

    if (!Number.isSafeInteger(subtotalCents)) {
      return null;
    }

    result.push({
      description,
      quantity: (quantityHundredths / 100).toFixed(2),
      unit_price: centsToMoney(unitPriceCents),
      line_total: centsToMoney(lineTotalCents)
    });
  }

  return {
    items: result,
    subtotalCents
  };
}

export default async function handler(req, res) {
  const admin = requireAdmin(req, res);

  if (!admin) return;

  // ==========================================
  // GET: Retrieve invoices or invoice details
  // ==========================================

  if (req.method === "GET") {
    try {
      const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
      );

            // Invoice dashboard statistics
      if (url.searchParams.get("view") === "dashboard") {
        const [statistics] = await pool.execute(
          `SELECT
            COUNT(*) AS total_invoices,
            SUM(CASE WHEN status = 'issued' THEN 1 ELSE 0 END) AS issued_invoices,
            SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft_invoices,
            SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_invoices,

            COALESCE(SUM(
              CASE WHEN status = 'issued' THEN total_amount ELSE 0 END
            ), 0) AS total_invoiced,

            COALESCE(SUM(
              CASE WHEN status = 'issued' THEN COALESCE(p.amount_paid, 0) ELSE 0 END
            ), 0) AS total_received,

            COALESCE(SUM(
              CASE WHEN status = 'issued'
              THEN GREATEST(total_amount - COALESCE(p.amount_paid, 0), 0)
              ELSE 0 END
            ), 0) AS outstanding_amount,

            SUM(CASE
              WHEN status = 'issued' AND COALESCE(p.amount_paid, 0) >= total_amount
              THEN 1 ELSE 0 END
            ) AS paid_invoices,

            SUM(CASE
              WHEN status = 'issued'
              AND COALESCE(p.amount_paid, 0) > 0
              AND COALESCE(p.amount_paid, 0) < total_amount
              THEN 1 ELSE 0 END
            ) AS partially_paid_invoices,

            SUM(CASE
              WHEN status = 'issued' AND COALESCE(p.amount_paid, 0) = 0
              THEN 1 ELSE 0 END
            ) AS unpaid_invoices,

            SUM(CASE
              WHEN status = 'issued'
              AND due_date IS NOT NULL
              AND due_date < CURRENT_DATE()
              AND COALESCE(p.amount_paid, 0) < total_amount
              THEN 1 ELSE 0 END
            ) AS overdue_invoices

          FROM invoices i
          LEFT JOIN (
            SELECT invoice_id, SUM(amount) AS amount_paid
            FROM invoice_payments
            GROUP BY invoice_id
          ) p ON p.invoice_id = i.id`
        );

        const [recentInvoices] = await pool.execute(
          `SELECT
            i.id,
            i.invoice_number,
            i.customer_name,
            i.invoice_date,
            i.due_date,
            i.total_amount,
            i.status,
            COALESCE(p.amount_paid, 0.00) AS amount_paid,
            GREATEST(
              i.total_amount - COALESCE(p.amount_paid, 0),
              0
            ) AS outstanding_balance
          FROM invoices i
          LEFT JOIN (
            SELECT invoice_id, SUM(amount) AS amount_paid
            FROM invoice_payments
            GROUP BY invoice_id
          ) p ON p.invoice_id = i.id
          ORDER BY i.created_at DESC
          LIMIT 10`
        );

        const [monthlyRevenue] = await pool.execute(
          `SELECT
            DATE_FORMAT(payment_date, '%Y-%m') AS month,
            SUM(amount) AS revenue
          FROM invoice_payments
          WHERE payment_date >= DATE_SUB(
            CURRENT_DATE(), INTERVAL 11 MONTH
          )
          GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
          ORDER BY month ASC`
        );

        return res.status(200).json({
          success: true,
          statistics: statistics[0],
          recent_invoices: recentInvoices,
          monthly_revenue: monthlyRevenue
        });
      }

      const id = url.searchParams.get("id");
      const search = (url.searchParams.get("search") || "").trim();
      const status = url.searchParams.get("status") || "all";

      if (
        status !== "all" &&
        !["draft", "issued", "cancelled"].includes(status)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid invoice status filter."
        });
      }

      // Individual invoice details
      if (id !== null) {
        const invoiceId = validId(id);

        if (!invoiceId) {
          return res.status(400).json({
            success: false,
            message: "A valid invoice ID is required."
          });
        }

        const [invoices] = await pool.execute(
          `SELECT
            i.*,
            COALESCE(p.amount_paid, 0.00) AS amount_paid
          FROM invoices i
          LEFT JOIN (
            SELECT invoice_id, SUM(amount) AS amount_paid
            FROM invoice_payments
            GROUP BY invoice_id
          ) p ON p.invoice_id = i.id
          WHERE i.id = ?
          LIMIT 1`,
          [invoiceId]
        );

        if (invoices.length === 0) {
          return res.status(404).json({
            success: false,
            message: "Invoice not found."
          });
        }

        const [items] = await pool.execute(
          `SELECT
            id,
            description,
            quantity,
            unit_price,
            line_total,
            sort_order
          FROM invoice_items
          WHERE invoice_id = ?
          ORDER BY sort_order ASC, id ASC`,
          [invoiceId]
        );

        const [payments] = await pool.execute(
          `SELECT
            id,
            amount,
            payment_method,
            transaction_reference,
            payment_date,
            notes,
            created_at
          FROM invoice_payments
          WHERE invoice_id = ?
          ORDER BY payment_date DESC, id DESC`,
          [invoiceId]
        );

        return res.status(200).json({
          success: true,
          invoice: invoices[0],
          items,
          payments
        });
      }

      // Invoice directory
      const conditions = [];
      const params = [];

      if (status !== "all") {
        conditions.push("i.status = ?");
        params.push(status);
      }

      if (search) {
        conditions.push(`(
          i.invoice_number LIKE ?
          OR i.customer_name LIKE ?
          OR i.customer_email LIKE ?
          OR i.customer_company LIKE ?
        )`);

        const term = `%${search}%`;

        params.push(term, term, term, term);
      }

      let sql = `
        SELECT
          i.*,
          COALESCE(p.amount_paid, 0.00) AS amount_paid
        FROM invoices i
        LEFT JOIN (
          SELECT invoice_id, SUM(amount) AS amount_paid
          FROM invoice_payments
          GROUP BY invoice_id
        ) p ON p.invoice_id = i.id
      `;

      if (conditions.length > 0) {
        sql += " WHERE " + conditions.join(" AND ");
      }

      sql += " ORDER BY i.created_at DESC LIMIT 200";

      const [invoices] = await pool.execute(sql, params);

      return res.status(200).json({
        success: true,
        total: invoices.length,
        invoices
      });

    } catch (error) {
      console.error("Invoice retrieval error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to retrieve invoices."
      });
    }
  }

  // ==========================================
  // POST: Create a new invoice
  // ==========================================

  if (req.method === "POST") {
    const connection = await pool.getConnection();

    try {
      const {
        customer_id,
        invoice_date,
        due_date,
        items,
        discount_amount = "0.00",
        tax_amount = "0.00",
        notes,
        payment_instructions
      } = req.body || {};

      const customerId = validId(customer_id);

      if (!customerId) {
        return res.status(400).json({
          success: false,
          message: "A valid customer is required."
        });
      }

      const invoiceDate = validDate(invoice_date, true);

      if (!invoiceDate) {
        return res.status(400).json({
          success: false,
          message: "A valid invoice date is required."
        });
      }

      const dueDate = due_date
        ? validDate(due_date)
        : null;

      if (due_date && !dueDate) {
        return res.status(400).json({
          success: false,
          message: "Invalid invoice due date."
        });
      }

      if (dueDate && dueDate < invoiceDate) {
        return res.status(400).json({
          success: false,
          message: "Due date cannot be earlier than invoice date."
        });
      }

      const calculated = validItems(items);

      if (!calculated) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid invoice items."
        });
      }

      const discountCents = moneyToCents(discount_amount);
      const taxCents = moneyToCents(tax_amount);

      if (
        discountCents === null ||
        taxCents === null ||
        discountCents > calculated.subtotalCents
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid discount or tax amount."
        });
      }

      const totalCents =
        calculated.subtotalCents - discountCents + taxCents;

      if (!Number.isSafeInteger(totalCents) || totalCents < 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid invoice total."
        });
      }

      if (
        typeof notes === "string" && notes.length > 10000 ||
        typeof payment_instructions === "string" &&
        payment_instructions.length > 10000
      ) {
        return res.status(400).json({
          success: false,
          message: "Invoice notes or payment instructions are too long."
        });
      }

      await connection.beginTransaction();

      // Retrieve customer details for the invoice snapshot.
      const [customers] = await connection.execute(
        `SELECT id, name, email, phone, company
         FROM customers
         WHERE id = ?
         LIMIT 1`,
        [customerId]
      );

      if (customers.length === 0) {
        await connection.rollback();

        return res.status(404).json({
          success: false,
          message: "Customer not found."
        });
      }

      const customer = customers[0];

      // Create invoice first to obtain its unique ID.
      const [invoiceResult] = await connection.execute(
        `INSERT INTO invoices (
          customer_id,
          customer_name,
          customer_email,
          customer_phone,
          customer_company,
          invoice_date,
          due_date,
          currency,
          subtotal,
          discount_amount,
          tax_amount,
          total_amount,
          status,
          notes,
          payment_instructions,
          created_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, 'KES', ?, ?, ?, ?, 'draft', ?, ?, ?)`,
        [
          customer.id,
          customer.name,
          customer.email,
          customer.phone,
          customer.company,
          invoiceDate,
          dueDate,
          centsToMoney(calculated.subtotalCents),
          centsToMoney(discountCents),
          centsToMoney(taxCents),
          centsToMoney(totalCents),
          notes?.trim() || null,
          payment_instructions?.trim() || null,
          admin.id
        ]
      );

      const invoiceId = invoiceResult.insertId;
      const invoiceYear = invoiceDate.slice(0, 4);

      const invoiceNumber =
        `BMIT-${invoiceYear}-${String(invoiceId).padStart(6, "0")}`;

      await connection.execute(
        `UPDATE invoices
         SET invoice_number = ?
         WHERE id = ?`,
        [invoiceNumber, invoiceId]
      );

      // Insert invoice line items.
      for (let index = 0; index < calculated.items.length; index++) {
        const item = calculated.items[index];

        await connection.execute(
          `INSERT INTO invoice_items (
            invoice_id,
            description,
            quantity,
            unit_price,
            line_total,
            sort_order
          )
          VALUES (?, ?, ?, ?, ?, ?)`,
          [
            invoiceId,
            item.description,
            item.quantity,
            item.unit_price,
            item.line_total,
            index
          ]
        );
      }

      await connection.commit();

      return res.status(201).json({
        success: true,
        message: "Invoice created successfully.",
        invoice: {
          id: invoiceId,
          invoice_number: invoiceNumber,
          customer_id: customer.id,
          customer_name: customer.name,
          invoice_date: invoiceDate,
          due_date: dueDate,
          subtotal: centsToMoney(calculated.subtotalCents),
          discount_amount: centsToMoney(discountCents),
          tax_amount: centsToMoney(taxCents),
          total_amount: centsToMoney(totalCents),
          status: "draft"
        }
      });

    } catch (error) {
      await connection.rollback();

      console.error("Invoice creation error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to create invoice."
      });

    } finally {
      connection.release();
    }
  }

  // ==========================================
  // PATCH: Issue a draft invoice
  // ==========================================

  if (req.method === "PATCH") {
    try {
      const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
      );

      const invoiceId = validId(
        url.searchParams.get("id") || req.body?.id
      );

      const action = req.body?.action;

      if (!invoiceId || action !== "issue") {
        return res.status(400).json({
          success: false,
          message: "A valid invoice ID and issue action are required."
        });
      }

      const [result] = await pool.execute(
        `UPDATE invoices
         SET status = 'issued',
             issued_at = CURRENT_TIMESTAMP
         WHERE id = ?
           AND status = 'draft'`,
        [invoiceId]
      );

      if (result.affectedRows === 0) {
        const [existing] = await pool.execute(
          "SELECT id, status FROM invoices WHERE id = ? LIMIT 1",
          [invoiceId]
        );

        if (existing.length === 0) {
          return res.status(404).json({
            success: false,
            message: "Invoice not found."
          });
        }

        return res.status(400).json({
          success: false,
          message: "Only draft invoices can be issued."
        });
      }

      return res.status(200).json({
        success: true,
        message: "Invoice issued successfully."
      });

    } catch (error) {
      console.error("Invoice issuing error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to issue invoice."
      });
    }
  }

  return res.status(405).json({
    success: false,
    message: "Method not allowed."
  });
}