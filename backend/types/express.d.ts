declare global {
  namespace Express {
    interface Request {
      validated?: {
        params?: Record<string, unknown>;
        body?: unknown;
        query?: Record<string, unknown>;
      };
      user?: {
        id: string;
        name: string;
        email: string;
        role: string;
      };
    }
  }
}

export {};
