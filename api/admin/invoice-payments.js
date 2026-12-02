import pool from "../../db.js";
import { requireAdmin } from "../../lib/adminAuth.js";

const VALID_METHODS = [
  "mpesa",
  "bank_transfer",
  "cash",
  "other"
];

function validId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function moneyToCents(value) {
  const amount = String(value ?? "").trim();

  if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
    return null;
  }

  const [whole, fraction = ""] = amount.split(".");
  const cents =
    Number(whole) * 100 +
    Number(fraction.padEnd(2, "0"));

  return Number.isSafeInteger(cents) ? cents : null;
}

function centsToMoney(cents) {
  return (cents / 100).toFixed(2);
}

function validDate(value) {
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

export default async function handler(req, res) {
  const admin = requireAdmin(req, res);

  if (!admin) return;

  // ==========================================
  // GET: Retrieve payments for an invoice
  // ==========================================

  if (req.method === "GET") {
    try {
      const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
      );

      const invoiceId = validId(
        url.searchParams.get("invoice_id")
      );

      if (!invoiceId) {
        return res.status(400).json({
          success: false,
          message: "A valid invoice ID is required."
        });
      }

      const [invoices] = await pool.execute(
        `SELECT id, invoice_number, total_amount, status
         FROM invoices
         WHERE id = ?
         LIMIT 1`,
        [invoiceId]
      );

      if (invoices.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Invoice not found."
        });
      }

      const [payments] = await pool.execute(
        `SELECT
          id,
          invoice_id,
          amount,
          payment_method,
          transaction_reference,
          payment_date,
          notes,
          recorded_by,
          created_at
         FROM invoice_payments
         WHERE invoice_id = ?
         ORDER BY payment_date DESC, id DESC`,
        [invoiceId]
      );

      const [summary] = await pool.execute(
        `SELECT
          COALESCE(SUM(amount), 0.00) AS amount_paid
         FROM invoice_payments
         WHERE invoice_id = ?`,
        [invoiceId]
      );

      const totalCents = moneyToCents(
        invoices[0].total_amount
      );

      const paidCents = moneyToCents(
        summary[0].amount_paid
      );

      const outstandingCents = Math.max(
        0,
        totalCents - paidCents
      );

      return res.status(200).json({
        success: true,
        invoice: invoices[0],
        payments,
        summary: {
          total_amount: centsToMoney(totalCents),
          amount_paid: centsToMoney(paidCents),
          outstanding_balance: centsToMoney(
            outstandingCents
          )
        }
      });

    } catch (error) {
      console.error("Payment retrieval error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to retrieve payments."
      });
    }
  }

  // ==========================================
  // POST: Record a customer payment
  // ==========================================

  if (req.method === "POST") {
    const connection = await pool.getConnection();

    try {
      const {
        invoice_id,
        amount,
        payment_method,
        transaction_reference,
        payment_date,
        notes
      } = req.body || {};

      const invoiceId = validId(invoice_id);
      const amountCents = moneyToCents(amount);
      const method = payment_method || "mpesa";
      const paymentDate = validDate(payment_date);

      const reference =
        typeof transaction_reference === "string"
          ? transaction_reference.trim()
          : "";

      const paymentNotes =
        typeof notes === "string"
          ? notes.trim()
          : "";

      if (!invoiceId) {
        return res.status(400).json({
          success: false,
          message: "A valid invoice ID is required."
        });
      }

      if (amountCents === null || amountCents <= 0) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid payment amount."
        });
      }

      if (!VALID_METHODS.includes(method)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment method."
        });
      }

      if (!paymentDate) {
        return res.status(400).json({
          success: false,
          message: "A valid payment date is required."
        });
      }

      if (
        reference.length > 150 ||
        paymentNotes.length > 10000
      ) {
        return res.status(400).json({
          success: false,
          message: "Payment reference or notes are too long."
        });
      }

      await connection.beginTransaction();

      // Lock invoice to prevent simultaneous overpayments.
      const [invoices] = await connection.execute(
        `SELECT id, invoice_number, total_amount, status
         FROM invoices
         WHERE id = ?
         FOR UPDATE`,
        [invoiceId]
      );

      if (invoices.length === 0) {
        await connection.rollback();

        return res.status(404).json({
          success: false,
          message: "Invoice not found."
        });
      }

      const invoice = invoices[0];

      if (invoice.status !== "issued") {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "Payments can only be recorded against issued invoices."
        });
      }

      const [paymentSummary] = await connection.execute(
        `SELECT COALESCE(SUM(amount), 0.00) AS amount_paid
         FROM invoice_payments
         WHERE invoice_id = ?`,
        [invoiceId]
      );

      const totalCents = moneyToCents(
        invoice.total_amount
      );

      const paidCents = moneyToCents(
        paymentSummary[0].amount_paid
      );

      const outstandingCents =
        totalCents - paidCents;

      if (amountCents > outstandingCents) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "Payment exceeds the outstanding balance.",
          outstanding_balance: centsToMoney(
            outstandingCents
          )
        });
      }

      // Record payment.
      const [result] = await connection.execute(
        `INSERT INTO invoice_payments (
          invoice_id,
          amount,
          payment_method,
          transaction_reference,
          payment_date,
          notes,
          recorded_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          invoiceId,
          centsToMoney(amountCents),
          method,
          reference || null,
          paymentDate,
          paymentNotes || null,
          admin.id
        ]
      );

      await connection.commit();

      const newPaidCents = paidCents + amountCents;
      const newOutstandingCents =
        totalCents - newPaidCents;

      let paymentStatus = "partially_paid";

      if (newOutstandingCents === 0) {
        paymentStatus = "paid";
      }

      return res.status(201).json({
        success: true,
        message: "Payment recorded successfully.",
        payment: {
          id: result.insertId,
          invoice_id: invoiceId,
          amount: centsToMoney(amountCents),
          payment_method: method,
          transaction_reference: reference || null,
          payment_date: paymentDate
        },
        summary: {
          total_amount: centsToMoney(totalCents),
          amount_paid: centsToMoney(newPaidCents),
          outstanding_balance: centsToMoney(
            newOutstandingCents
          ),
          payment_status: paymentStatus
        }
      });

    } catch (error) {
      await connection.rollback();

      console.error("Payment recording error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to record payment."
      });

    } finally {
      connection.release();
    }
  }

  return res.status(405).json({
    success: false,
    message: "Method not allowed."
  });
}