declare global {
  namespace Express {
    interface Request {
      user?: {
        sub: string;
        role: 'admin' | 'customer';
        email: string;
      };
    }
  }
}

export {};
