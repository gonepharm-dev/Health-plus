import type { NextFunction, Request, Response } from "express";
import AppError from "../../utils/AppError";
import DatabaseInstance, { DatabaseUrl } from "../../middlewares/database";
import { verifyToken } from "../../utils/verifyToken";

export const ProfilePicture = async function (req: any, res: Response, next: NextFunction) {
    try {
        const file = req.file;

        const authHeaders = req.headers.authorization;

        if (!authHeaders) {
            return next(new AppError('No authorization headers', 401));
        }

        const token = authHeaders.split(' ')[1];

        if (!token) {
            return next(new AppError('You are not logged in', 401));
        }

        const userData = await verifyToken(token).catch(() => null);

        if (!userData) {
            return next(new AppError('Invalid or expired token', 401));
        }

        if (!file) {
            return next(new AppError('No file uploaded', 401));
        }

        // Create a File object for PocketBase
        const fileForPocketBase = new File([file.buffer], file.originalname, {
            type: file.mimetype,
        });

        // Update the user's avatar in PocketBase
        const updatedUser = await DatabaseInstance.collection('users').update(userData.id, {
            'avatar': fileForPocketBase,
        });

        // Construct the image URL
        const imageUrl = `${DatabaseUrl}/api/files/${updatedUser.collectionId}/${updatedUser.id}/${updatedUser.avatar}`;

        const finalUpdatedUser = await DatabaseInstance.collection('users').update(userData.id, {
            imageUrl: imageUrl, 
        });

        res.status(200).json({
            status: 'success',
            message: 'Profile picture updated successfully',
            data: finalUpdatedUser,
        });
    } catch (error: any) {
        console.error('Error adding profile picture:', error);
        return next(new AppError('Error adding profile picture', 500));
    }
};