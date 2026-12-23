import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Sends visitors to /ka or /en based on their saved choice or browser language.
export default createMiddleware(routing);

export const config = {
  // Skip API routes, Next.js internals and files such as images.
  matcher: "/((?!api|_next|.*\\..*).*)",
};
