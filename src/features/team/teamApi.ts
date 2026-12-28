import type { PublishedManifest } from "../../domain/driverManifest";
import { serializeWorkspace } from "../projects/workspaceStorage";
import type { Workspace } from "../projects/workspaceStorage";

export interface TeamSession {
  company: string;
  role: "planner" | "driver";
}

export interface TeamWorkspaceSnapshot {
  revision: number;
  workspace: Workspace | null;
}

async function api<T>(path: string, method = "GET", body?: Record<string, unknown>): Promise<T> {
  const result = await fetch(`/api/${path}`, {
    method,
    cache: "no-store",
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (!result.ok) {
    const response = await result.json().catch(() => null);
    throw new Error(response?.error || "The workspace service is unavailable.");
  }
  return result.json();
}

export function loadSession() {
  return api<TeamSession>("session");
}

export function loadTeamWorkspace() {
  return api<TeamWorkspaceSnapshot>("workspace");
}

export function saveTeamWorkspace(workspace: Workspace, revision: number) {
  return api<{ revision: number }>("workspace", "PUT", {
    workspace: JSON.parse(serializeWorkspace(workspace)), revision,
  });
}

export function revertTeamWorkspace(revision: number) {
  return api<TeamWorkspaceSnapshot>("workspace/previous", "POST", { revision });
}

export async function loadManifests() {
  return (await api<{ manifests: PublishedManifest[] }>("manifests")).manifests;
}

export function publishManifest(projectId: string, revision: number) {
  return api<PublishedManifest>("manifests", "POST", { projectId, revision });
}

export function retractManifest(projectId: string, publishedAt: string) {
  return api("manifests", "DELETE", { projectId, publishedAt });
}

export function sandboxBillingStatus() {
  return api<{ enabled: boolean; subscription: { status: string; access_until: number; cancel_pending: number } | null }>("billing/sandbox");
}

export function startSandboxCheckout(cycle: "monthly" | "quarterly" | "yearly") {
  return api<{ url: string }>("billing/sandbox/checkout", "POST", { cycle });
}

export function cancelSandboxCheckout() {
  return api<{ cancelPending: boolean }>("billing/sandbox/cancel", "POST", {});
}
