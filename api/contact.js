import pool from "../db.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed.",
    });
  }

  const { name, email, company, service, message } = req.body || {};

  // Validate required fields
  if (
    !name?.trim() ||
    !email?.trim() ||
    !service?.trim() ||
    !message?.trim()
  ) {
    return res.status(400).json({
      success: false,
      message: "Please complete all required fields.",
    });
  }

  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanCompany = company?.trim() || null;
  const cleanService = service.trim();
  const cleanMessage = message.trim();

  // Basic validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(cleanEmail)) {
    return res.status(400).json({
      success: false,
      message: "Please enter a valid email address.",
    });
  }

  if (
    cleanName.length > 150 ||
    cleanEmail.length > 255 ||
    cleanService.length > 100 ||
    (cleanCompany && cleanCompany.length > 150)
  ) {
    return res.status(400).json({
      success: false,
      message: "One or more fields are too long.",
    });
  }

  if (cleanMessage.length > 10000) {
    return res.status(400).json({
      success: false,
      message: "Your message is too long.",
    });
  }

  let connection;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Find an existing customer by email
    const [existingCustomers] = await connection.execute(
      `SELECT id FROM customers
       WHERE email = ?
       LIMIT 1`,
      [cleanEmail]
    );

    let customerId;

    if (existingCustomers.length > 0) {
      customerId = existingCustomers[0].id;

      await connection.execute(
        `UPDATE customers
         SET name = ?, company = ?
         WHERE id = ?`,
        [cleanName, cleanCompany, customerId]
      );
    } else {
      const [customerResult] = await connection.execute(
        `INSERT INTO customers (name, email, company)
         VALUES (?, ?, ?)`,
        [cleanName, cleanEmail, cleanCompany]
      );

      customerId = customerResult.insertId;
    }

    const subject = `${cleanService} enquiry`;

    // Save the enquiry
    await connection.execute(
      `INSERT INTO contacts
       (name, email, subject, message, status)
       VALUES (?, ?, ?, ?, 'new')`,
      [cleanName, cleanEmail, subject, cleanMessage]
    );

    // Create a trackable service request
    await connection.execute(
      `INSERT INTO service_requests
       (customer_id, service_type, subject, description, status, priority)
       VALUES (?, ?, ?, ?, 'pending', 'medium')`,
      [customerId, cleanService, subject, cleanMessage]
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: "Your enquiry has been submitted successfully.",
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Contact submission error:", error);

    return res.status(500).json({
      success: false,
      message: "We could not submit your enquiry. Please try again.",
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
}