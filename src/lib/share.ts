import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";
import { clientIp, isRateLimited, rateLimit } from "@/lib/rateLimit";

const MAX_FAILED_PASSWORDS = 10;
const FAIL_WINDOW_MS = 10 * 60 * 1000;

export type ShareCheck =
    | { ok: true; send: NonNullable<Awaited<ReturnType<typeof prisma.send.findFirst>>> }
    | { ok: false; status: 401 | 404 | 429 };

/**
 * Server-side gate for every public share operation. Verifies the share exists and,
 * if it is password protected, that the password is right. Failed passwords are
 * rate limited per client IP and share.
 */
export async function checkShare(req: Request, shareId: unknown, password: unknown): Promise<ShareCheck> {
    if (typeof shareId !== "string" || shareId.length === 0 || shareId.length > 64) {
        return { ok: false, status: 404 };
    }
    const failKey = `sharefail:${clientIp(req)}:${shareId}`;
    if (isRateLimited(failKey, MAX_FAILED_PASSWORDS)) return { ok: false, status: 429 };

    const send = await prisma.send.findFirst({ where: { id: shareId } });
    if (!send) return { ok: false, status: 404 };

    if (send.hasPassword) {
        const valid =
            typeof password === "string" &&
            password.length > 0 &&
            password.length <= 200 &&
            (await bcrypt.compare(password, send.password));
        if (!valid) {
            rateLimit(failKey, MAX_FAILED_PASSWORDS, FAIL_WINDOW_MS);
            return { ok: false, status: 401 };
        }
    }
    return { ok: true, send };
}
