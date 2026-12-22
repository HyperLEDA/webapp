import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

export function handleAladinProxy(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<boolean>;

export function aladinProxyPlugin(): Plugin;
