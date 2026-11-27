import type { Request } from 'express';
import type { UserAccount } from './entities/user-account.entity';
import type { UserSession } from './entities/user-session.entity';

export interface AuthenticatedRequest extends Request {
  user: UserAccount;
  session: UserSession;
  sessionToken: string;
}

export interface RequestContext { ipAddress?: string; userAgent?: string; }
export function requestContext(req: Request): RequestContext {
  return { ipAddress: req.ip, userAgent: req.get('user-agent') };
}
