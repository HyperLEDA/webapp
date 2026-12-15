import { config } from "@leda/lib/config";
import { createClient as createAdminClient } from "./admin/client";
import { createClient as createTasksClient } from "./tasks/client";

export const adminClient = createAdminClient({
  baseUrl: config.adminBaseUrl,
  credentials: "include",
});

export const tasksClient = createTasksClient({
  baseUrl: config.tasksBaseUrl,
  credentials: "include",
});
