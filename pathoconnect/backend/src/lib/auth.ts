import { Request, Response, NextFunction } from "express";
import { supabaseAdmin } from "./supabase";

export type Role = "pathologist" | "hospital" | "patient";

export interface AuthUser {
  id: string;
  email?: string;
  role: Role;
  full_name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Checks the "Authorization: Bearer <token>" header and loads the user's profile.
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing login token" });

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: "Invalid or expired token" });

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", data.user.id)
    .single();
  if (!profile) return res.status(403).json({ error: "Profile not found" });

  req.user = {
    id: profile.id,
    email: data.user.email,
    role: profile.role as Role,
    full_name: profile.full_name,
  };
  next();
}

// Usage: router.post("/", requireAuth, requireRole("hospital"), handler)
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Only ${roles.join(" / ")} accounts can do this` });
    }
    next();
  };
}
