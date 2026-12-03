import { checkShare } from "@/lib/share";

export async function POST(req: Request) {
    let body: any;
    try {
        body = await req.json();
    } catch {
        return Response.json({ error: "bad request" }, { status: 400 });
    }
    const { enteredPassword, fileId } = body ?? {};
    const result = await checkShare(req, fileId, enteredPassword);
    if (result.ok) return Response.json({ ispasswordcorrect: true });
    if (result.status === 429) return Response.json({ error: "too many attempts" }, { status: 429 });
    if (result.status === 404) return Response.json({ error: "not found" }, { status: 404 });
    return Response.json({ ispasswordcorrect: false });
}
