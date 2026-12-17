// Extend Express Request with the decoded JWT user
interface DecodedUser {
  id: string;
  userId?: string;
  username: string;
  role: string;
  displayName?: string;
  agentId?: string;
}

declare global {
  namespace Express {
    interface Request {
      // Populated by the auth middleware. Typed as required because every
      // route that reads it sits behind authenticate(); unauthenticated
      // routes never touch req.user.
      user: DecodedUser;
    }
  }
}

export {};
