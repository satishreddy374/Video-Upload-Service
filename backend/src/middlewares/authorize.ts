import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest, UserRole } from '../types';
import { ApiError } from '../utils/ApiError';

const ROLE_HIERARCHY: Record<UserRole, number> = {
  [UserRole.VIEWER]: 1,
  [UserRole.EDITOR]: 2,
  [UserRole.ADMIN]: 3,
};

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;
    const userRoleLevel = ROLE_HIERARCHY[authReq.user.role];
    const hasPermission = allowedRoles.some(
      (role) => userRoleLevel >= ROLE_HIERARCHY[role],
    );

    if (!hasPermission) {
      return next(
        ApiError.forbidden(
          `Access denied. Required role: ${allowedRoles.join(' or ')}. Your role: ${authReq.user.role}`,
        ),
      );
    }

    next();
  };
}

export function requireOwnerOrAdmin(getOwnerId: (req: AuthenticatedRequest) => string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;
    const ownerId = getOwnerId(authReq);
    if (authReq.user.id !== ownerId && authReq.user.role !== UserRole.ADMIN) {
      return next(ApiError.forbidden('You do not have permission to access this resource'));
    }
    next();
  };
}
