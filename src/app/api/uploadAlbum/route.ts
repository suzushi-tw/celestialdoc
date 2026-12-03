import { NextResponse, NextRequest } from "next/server";
// import { db } from '@/db'
// import { getKindeServerSession } from '@kinde-oss/kinde-auth-nextjs/server'
// import { PDFLoader } from 'langchain/document_loaders/fs/pdf'
// import { OpenAIEmbeddings } from 'langchain/embeddings/openai'
// import { PineconeStore } from 'langchain/vectorstores/pinecone'
// import { pinecone } from '@/lib/pinecone'

import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

import { auth } from "@clerk/nextjs";
import prisma from "@/lib/prisma";
import { isOwnedKey } from "@/lib/uploadKey";


const client = new S3Client({
    region: process.env.S3_UPLOAD_REGION,
    credentials: {
        secretAccessKey: process.env.S3_UPLOAD_SECRET || '',
        accessKeyId: process.env.S3_UPLOAD_KEY || '',
    },
});



export async function POST(req: Request, res: Response) {

    if (req.method === 'POST') {


        const body = await req.json();
        const { userId } = auth();
        if (!userId) {
            return NextResponse.json({ error: "unauthorized" }, { status: 401 });
        }
        const { file_key, file_name } = body;
        if (!isOwnedKey(userId, file_key) || typeof file_name !== "string") {
            return NextResponse.json({ error: "invalid key" }, { status: 400 });
        }

     
        let fileurl = "";
        if (process.env.R2_S3_ENDPOINT) {
            fileurl=process.env.R2_URL + encodeURIComponent(file_key);
        } else {
            fileurl = `https://${process.env.S3_UPLOAD_BUCKET}.s3.${process.env.S3_UPLOAD_REGION}.amazonaws.com/${file_key}`;
        }

        const file = {
            key: file_key,
            name: file_name,
            url: fileurl,
        };

        try {
            const [inFiles, inAlbum] = await Promise.all([
                prisma.file.findFirst({ where: { key: file.key } }),
                prisma.album.findFirst({ where: { key: file.key } }),
            ]);
            if (inFiles || inAlbum) {
                return NextResponse.json({ error: "key already registered" }, { status: 409 });
            }


            const createdFile = await prisma.album.create({
                data: {
                    key: file.key,
                    name: file.name,
                    userId: userId,
                    url: file.url,
                },
            })

            return NextResponse.json(
                {
                    success: "file created successfully"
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