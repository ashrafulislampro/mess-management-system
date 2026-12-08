import "next-auth";
import "next-auth/jwt";

type GlobalRole = "SUPER_ADMIN" | "USER";

declare module "next-auth" {
  interface User {
    globalRole: GlobalRole;
  }
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      globalRole: GlobalRole;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    globalRole: GlobalRole;
  }
}
