import Fastify from "fastify";

import { membersRoutes } from "./modules/members/members.routes";
import { classesRoutes } from "./modules/classes/classes.routes";
import { bookingsRoutes } from "./modules/bookings/bookings.routes";
import { adminRoutes } from "./modules/admin/admin.routes";
export function buildApp() {
  const app = Fastify({
    logger: true,
  });

  app.get("/health", async () => {
    return {
      status: "ok",
    };
  });
app.addContentTypeParser(
  "application/json",
  { parseAs: "string" },
  (request, body, done) => {
    if (body === "") {
      done(null, undefined);
      return;
    }

    try {
      done(null, JSON.parse(body as string));
    } catch (error) {
      done(error as Error);
    }
  }
);
  app.register(membersRoutes);
  app.register(classesRoutes);
  app.register(bookingsRoutes);
  app.register(adminRoutes);
  return app;
}