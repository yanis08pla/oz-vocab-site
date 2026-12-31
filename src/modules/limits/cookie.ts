import "server-only";
import { cookies } from "next/headers";
import { LISTENING_COOKIE } from "./domain";

/** Vrai si la personne a dit, sur cet appareil, qu'elle ne peut pas écouter. */
export const cannotListenHere = async (user: string) => (await cookies()).get(LISTENING_COOKIE)?.value === user;
