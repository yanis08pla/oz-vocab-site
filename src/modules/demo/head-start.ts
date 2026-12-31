import "server-only";
import { cookies } from "next/headers";
import { isDemoOpen } from "./access";

const COOKIE = "oz-essai-barre";

/** Avance de la barre de niveau d'une démonstration, pour voir le test de passage sans tout apprendre. Toujours 0 sur le site officiel. */
export async function getHeadStart({ id, isTrial }: { id: string; isTrial: boolean }) {
  if (!isDemoOpen() || !isTrial) return 0;
  const [owner, points] = (await cookies()).get(COOKIE)?.value.split(":") ?? [];
  return owner === id ? clamp(Number(points)) : 0;
}

export async function setHeadStart(user: string, points: number) {
  const jar = await cookies();
  if (clamp(points) === 0) jar.delete(COOKIE);
  else jar.set(COOKIE, `${user}:${clamp(points)}`, { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.VERCEL_ENV !== undefined });
}

const clamp = (points: number) => (Number.isInteger(points) ? Math.min(100, Math.max(0, points)) : 0);
