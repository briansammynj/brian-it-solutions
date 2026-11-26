import { requireAdmin } from "../../lib/adminAuth.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed."
    });
  }

  const admin = requireAdmin(req, res);

  if (!admin) {
    return;
  }

  return res.status(200).json({
    success: true,
    user: admin
  });
}