import prisma from "@/lib/prisma";
import { auth } from "@clerk/nextjs";
import { rateLimit } from "@/lib/rateLimit";

const MAX_NAME = 200;
const MAX_TEXT = 200_000; // characters
const LANGUAGE_RE = /^[A-Za-z0-9_+#.\-]{0,30}$/;

export async function POST(req: Request) {
    const { userId } = auth();
    if (!userId) {
        return Response.json({ error: "unauthorized" }, { status: 401 });
    }
    if (!rateLimit(`gist:${userId}`, 30, 60 * 60 * 1000)) {
        return Response.json({ error: "too many requests" }, { status: 429 });
    }

    let body: any;
    try {
        body = await req.json();
    } catch {
        return Response.json({ error: "bad request" }, { status: 400 });
    }
    const { filename, language, text } = body ?? {};
    if (
        typeof filename !== "string" || filename.length === 0 || filename.length > MAX_NAME ||
        typeof language !== "string" || !LANGUAGE_RE.test(language) ||
        typeof text !== "string" || text.length === 0 || text.length > MAX_TEXT
    ) {
        return Response.json({ error: "invalid gist" }, { status: 400 });
    }

    try {
        const Gist = await prisma.gist.create({
            data: {
                name: filename,
                language: language,
                text: text,
            },
        })
        const gisturl = process.env.NEXT_PUBLIC_BASE_URL + "/gist/" + Gist.id
        return Response.json({ success: true, url: gisturl });
    } catch (error) {
        console.error("create gist failed", error);
        return Response.json({ error: "internal server error" }, { status: 500 });
    }
}
