import type { NextFunction, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import {
  extractBearerToken,
  type AuthenticatedRequest,
} from "../../middleware/auth.js";
import type { AuthService } from "./auth.service.js";
import {
  addressSchema,
  assignRoleSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  updateAddressSchema,
  updateProfileSchema,
} from "./auth.schema.js";

export class AuthController {
  constructor(private readonly service: AuthService) {}

  register = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = registerSchema.parse(req.body);
      const result = await this.service.register(body);
      return sendSuccess(res, result, 201);
    } catch (err) {
      next(err);
    }
  };

  login = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = loginSchema.parse(req.body);
      const session = await this.service.login(body);
      return sendSuccess(res, session, 200);
    } catch (err) {
      next(err);
    }
  };

  logout = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const token = extractBearerToken(req);
      if (token) {
        await this.service.logout(token);
      }
      return sendSuccess(res, { loggedOut: true });
    } catch (err) {
      next(err);
    }
  };

  forgotPassword = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = forgotPasswordSchema.parse(req.body);
      const result = await this.service.forgotPassword(body.email);
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  };

  me = async (req: AuthenticatedRequest, res: Response) => {
    return sendSuccess(res, { user: req.user!.profile });
  };

  updateMe = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = updateProfileSchema.parse(req.body);
      const updated = await this.service.updateProfile(req.user!.id, body);
      return sendSuccess(res, { user: updated });
    } catch (err) {
      next(err);
    }
  };

  listAddresses = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const addresses = await this.service.listAddresses(req.user!.id);
      return sendSuccess(res, { addresses });
    } catch (err) {
      next(err);
    }
  };

  createAddress = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = addressSchema.parse(req.body);
      const address = await this.service.createAddress(req.user!.id, body);
      return sendSuccess(res, { address }, 201);
    } catch (err) {
      next(err);
    }
  };

  updateAddress = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = updateAddressSchema.parse(req.body);
      const address = await this.service.updateAddress(req.user!.id, req.params.addressId, body);
      return sendSuccess(res, { address });
    } catch (err) {
      next(err);
    }
  };

  deleteAddress = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      await this.service.deleteAddress(req.user!.id, req.params.addressId);
      return sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  };

  assignRole = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = assignRoleSchema.parse(req.body);
      const updated = await this.service.assignRole(
        req.params.userId,
        body.role,
        req.user!.id
      );
      return sendSuccess(res, { user: updated });
    } catch (err) {
      next(err);
    }
  };
}
