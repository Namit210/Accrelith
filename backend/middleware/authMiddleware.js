import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const CMS_PERMISSIONS = [
  "cms:pages",
  "cms:media",
  "cms:services",
  "cms:blog",
  "cms:careers",
  "cms:applications",
  "cms:partners",
  "cms:testimonials",
  "cms:faqs",
  "cms:users",
];

export const ADMIN_ACCESS_LEVELS = [
  "super_admin",
  "content_editor",
  "hr_manager",
  "marketing_manager",
  "compliance_editor",
  "viewer",
];

export const ROLE_DEFAULT_PERMISSIONS = {
  super_admin: [...CMS_PERMISSIONS],
  content_editor: ["cms:pages", "cms:media", "cms:blog", "cms:faqs"],
  hr_manager: ["cms:careers", "cms:applications", "cms:media"],
  marketing_manager: [
    "cms:pages",
    "cms:media",
    "cms:services",
    "cms:blog",
    "cms:partners",
    "cms:testimonials",
  ],
  compliance_editor: ["cms:pages", "cms:faqs"],
  viewer: [],
};

export function resolveUserPermissions(user) {
  if (!user || user.role !== "admin") return [];
  const level = user.adminAccessLevel || "super_admin";
  if (level === "super_admin" && !Array.isArray(user.adminPermissions)) {
    return [...CMS_PERMISSIONS];
  }
  if (Array.isArray(user.adminPermissions) && user.adminPermissions.length > 0) {
    return user.adminPermissions.filter((perm) => CMS_PERMISSIONS.includes(perm));
  }
  return [...(ROLE_DEFAULT_PERMISSIONS[level] || [])];
}

export function hasCmsPermission(user, permission) {
  if (!user || user.role !== "admin") return false;
  const level = user.adminAccessLevel || "super_admin";
  if (level === "super_admin" && !Array.isArray(user.adminPermissions)) {
    return true;
  }
  const perms = resolveUserPermissions(user);
  return perms.includes(permission);
}

export const protect = async (req, res, next) => {
  try {
    const token = req.cookies?.token;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Not authenticated",
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User no longer exists",
      });
    }

    req.user = user;

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to access this resource",
      });
    }

    next();
  };
};

export const requireCmsPermission = (...requiredPermissions) => {
  return (req, res, next) => {
    if (!req.user || req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        message: "Admin access is required",
      });
    }

    const allowed = requiredPermissions.some((perm) =>
      hasCmsPermission(req.user, perm)
    );

    if (!allowed) {
      return res.status(403).json({
        success: false,
        code: "INSUFFICIENT_CMS_PERMISSION",
        message: `You do not have permission to perform this action (requires: ${requiredPermissions.join(" or ")})`,
      });
    }

    next();
  };
};
