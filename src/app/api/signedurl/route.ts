import { NextResponse, NextRequest } from "next/server";
import { auth } from "@clerk/nextjs";
import { rateLimit } from "@/lib/rateLimit";
import { generateUploadKey, ALBUM_EXTENSIONS } from "@/lib/uploadKey";

import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";


const S3client = new S3Client({
    region: process.env.S3_UPLOAD_REGION,
    credentials: {
        secretAccessKey: process.env.S3_UPLOAD_SECRET || '',
        accessKeyId: process.env.S3_UPLOAD_KEY || '',
    },
});

const R2client = new S3Client({
    endpoint: process.env.R2_S3_ENDPOINT,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
    },
    region: "auto",
});



export async function POST(req: Request, res: Response) {

    if (req.method === 'POST') {

        const { userId } = auth();
        if (!userId) {
            return NextResponse.json({ error: "unauthorized" }, { status: 401 });
        }

        if (!rateLimit(`sign:${userId}`, 120, 60 * 60 * 1000)) {
            return NextResponse.json({ error: "too many requests" }, { status: 429 });
        }

        const body = await req.json();
        const { file_type, file_size } = body;
        // Bound the upload size: the signed URL only accepts exactly this many bytes.
        const MAX_BYTES = 100 * 1024 * 1024;
        if (typeof file_size !== "number" || !Number.isInteger(file_size) || file_size <= 0 || file_size > MAX_BYTES) {
            return NextResponse.json({ error: "file too large or size missing (max 100 MB)" }, { status: 413 });
        }
        // The key is always generated here; any key sent by the client is ignored.
        const file_key = generateUploadKey(userId, file_type, ALBUM_EXTENSIONS);
        if (!file_key) {
            return NextResponse.json({ error: "unsupported file type" }, { status: 400 });
        }

        try {

            // const command = new GetObjectCommand({
            //     Bucket: process.env.S3_UPLOAD_BUCKET,
            //     Key: file_key,
            // });
            const s3command = new PutObjectCommand({
                Bucket: process.env.S3_UPLOAD_BUCKET,
                Key: file_key,
                ContentType: file_type,
                ContentLength: file_size,  // This should be the MIME type of your file
            });

            const r2command = new PutObjectCommand({
                Bucket: process.env.R2_BUCKET,
                Key: file_key,
                ContentType: file_type,
                ContentLength: file_size,
            });

            let signedUrl;
            if (process.env.R2_S3_ENDPOINT) {
                signedUrl = await getSignedUrl(R2client, r2command, { expiresIn: 3600 }); // URL expires in 1 hour
            } else {
                signedUrl = await getSignedUrl(S3client, s3command, { expiresIn: 3600 }); // URL expires in 1 hour
            }
            // console.log(signedUrl)
            return NextResponse.json(
                {
                    success: "file created successfully",
                    signedUrl: signedUrl,
                    file_key: file_key
                },
                { status: 200 }
            );


        } catch (error) {
            console.error(error);
            return NextResponse.json(
                { error: "internal server error" },
                { status: 500 }
            );
        }
    }
}




