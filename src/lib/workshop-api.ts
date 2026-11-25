import { STRAPI_URL } from "@/lib/strapi";

export class WorkshopDateUnavailable extends Error {}
export class WorkshopNotFound extends Error {}

export type WorkshopRegistration = { reference: string; workshopTitle: string; dateLabel: string; duplicate: boolean };

/** Saves a workshop registration in Strapi (server-only endpoint, protected by the shared site secret). */
export async function registerForWorkshop(data: {
  slug: string;
  dateValue: string;
  name: string;
  email: string;
  phone: string;
  note: string;
  language: "en" | "fr";
}): Promise<WorkshopRegistration> {
  const res = await fetch(`${STRAPI_URL}/api/workshop-register`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(process.env.SITE_SECRET ? { "x-site-key": process.env.SITE_SECRET } : {}) },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  if (res.status === 409) throw new WorkshopDateUnavailable();
  if (res.status === 404) throw new WorkshopNotFound();
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.reference) throw new Error(`Could not save the registration (${res.status})`);
  return json as WorkshopRegistration;
}
