import type { NextApiRequest, NextApiResponse } from "next";

// This route used to return every user record (emails and password hashes
// included) to anyone. The public timeline page now reads the one timeline it
// needs directly on the server, so nothing should call this any more.
export default function handler(_req: NextApiRequest, res: NextApiResponse) {
  res.status(410).json({ message: "Gone" });
}
