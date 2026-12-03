import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { checkShare } from "@/lib/share";

const client = new S3Client({
    region: process.env.S3_UPLOAD_REGION,
    credentials: {
        secretAccessKey: process.env.S3_UPLOAD_SECRET || "",
        accessKeyId: process.env.S3_UPLOAD_KEY || "",
    },
});

/** Signs a download URL for a share. The key comes from the share row, never from the client. */
export async function POST(req: Request) {
    let body: any;
    try {
        body = await req.json();
    } catch {
        return Response.json({ error: "bad request" }, { status: 400 });
    }
    const { shareId, password } = body ?? {};
    const result = await checkShare(req, shareId, password);
    if (!result.ok) return Response.json({ error: "denied" }, { status: result.status });
    if (!result.send.isDownloadEnabled) {
        return Response.json({ error: "download disabled" }, { status: 403 });
    }

    try {
        const filename = encodeURIComponent(result.send.name || "download");
        const url = await getSignedUrl(
            client,
            new GetObjectCommand({
                Bucket: process.env.S3_UPLOAD_BUCKET,
                Key: result.send.Key,
                ResponseContentDisposition: `attachment; filename*=UTF-8''${filename}`,
            }),
            { expiresIn: 900 }
        );
        return Response.json({ success: true, url });
    } catch (error) {
        console.error("share download failed", error);
        return Response.json({ error: "internal server error" }, { status: 500 });
    }
}
