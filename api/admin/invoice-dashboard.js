import pool from "../../db.js";
import { requireAdmin } from "../../lib/adminAuth.js";

export default async function handler(req, res) {
  const admin = requireAdmin(req, res);

  if (!admin) return;

  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed."
    });
  }

  try {
    // ==========================================
    // Invoice and payment statistics
    // ==========================================

    const [statistics] = await pool.execute(
      `SELECT
        COUNT(*) AS total_invoices,

        SUM(
          CASE WHEN status = 'issued'
          THEN 1 ELSE 0 END
        ) AS issued_invoices,

        SUM(
          CASE WHEN status = 'draft'
          THEN 1 ELSE 0 END
        ) AS draft_invoices,

        SUM(
          CASE WHEN status = 'cancelled'
          THEN 1 ELSE 0 END
        ) AS cancelled_invoices,

        COALESCE(
          SUM(
            CASE WHEN status = 'issued'
            THEN total_amount ELSE 0 END
          ), 0
        ) AS total_invoiced,

        COALESCE(
          SUM(
            CASE WHEN status = 'issued'
            THEN COALESCE(p.amount_paid, 0)
            ELSE 0 END
          ), 0
        ) AS total_received,

        COALESCE(
          SUM(
            CASE WHEN status = 'issued'
            THEN GREATEST(
              total_amount - COALESCE(p.amount_paid, 0),
              0
            )
            ELSE 0 END
          ), 0
        ) AS outstanding_amount,

        SUM(
          CASE
            WHEN status = 'issued'
              AND COALESCE(p.amount_paid, 0) >= total_amount
            THEN 1 ELSE 0
          END
        ) AS paid_invoices,

        SUM(
          CASE
            WHEN status = 'issued'
              AND COALESCE(p.amount_paid, 0) > 0
              AND COALESCE(p.amount_paid, 0) < total_amount
            THEN 1 ELSE 0
          END
        ) AS partially_paid_invoices,

        SUM(
          CASE
            WHEN status = 'issued'
              AND COALESCE(p.amount_paid, 0) = 0
            THEN 1 ELSE 0
          END
        ) AS unpaid_invoices,

        SUM(
          CASE
            WHEN status = 'issued'
              AND due_date IS NOT NULL
              AND due_date < CURRENT_DATE()
              AND COALESCE(p.amount_paid, 0) < total_amount
            THEN 1 ELSE 0
          END
        ) AS overdue_invoices

      FROM invoices i

      LEFT JOIN (
        SELECT
          invoice_id,
          SUM(amount) AS amount_paid
        FROM invoice_payments
        GROUP BY invoice_id
      ) p ON p.invoice_id = i.id`
    );

    // ==========================================
    // Recent invoices
    // ==========================================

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
        SELECT
          invoice_id,
          SUM(amount) AS amount_paid
        FROM invoice_payments
        GROUP BY invoice_id
      ) p ON p.invoice_id = i.id

      ORDER BY i.created_at DESC
      LIMIT 10`
    );

    // ==========================================
    // Monthly financial performance
    // ==========================================

    const [monthlyRevenue] = await pool.execute(
      `SELECT
        DATE_FORMAT(payment_date, '%Y-%m') AS month,
        SUM(amount) AS revenue

      FROM invoice_payments

      WHERE payment_date >= DATE_SUB(
        CURRENT_DATE(),
        INTERVAL 11 MONTH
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

  } catch (error) {
    console.error("Invoice dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve invoice dashboard data."
    });
  }
}