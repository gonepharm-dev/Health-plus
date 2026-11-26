import type { NextFunction, Request, Response } from "express";
import dotenv from "dotenv";
import AppError from "../../utils/AppError";
import { verifyToken } from "../../utils/verifyToken";

dotenv.config();

// protecting routes
export const protect = async (req: any, res: Response, next: NextFunction) => {
  try {
    const authHeaders = req.headers.authorization;

    if (!authHeaders) {
      return next(new AppError('No authorization headers', 401));
    }

    const token = authHeaders.split(' ')[1];

    if (!token) {
      return next(new AppError('You are not logged in', 401));
    }

    // Verify signature + expiry against PocketBase
    const userData = await verifyToken(token).catch(() => null);

    if (!userData) {
      return next(new AppError('Invalid or expired token', 401));
    }

    // Attach the user to the request object
    req.user = userData;

    next();
  } catch (error:any) {
    return next(new AppError('Error protecting route',500));
  }
};