import { configRoutes } from "./config.js";
import { liveRoutes } from "./live.js";
import { massRoutes } from "./masses.js";
import { ministryRoutes } from "./ministries.js";
import { noticeRoutes } from "./notices.js";
import { sessionRoutes } from "./session.js";

export const routes = [...sessionRoutes, ...configRoutes, ...ministryRoutes, ...massRoutes, ...noticeRoutes, ...liveRoutes];
