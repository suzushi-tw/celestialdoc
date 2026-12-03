import { EmailTemplate } from '@/components/email-template';
import { Resend } from 'resend';
import { absoluteUrl } from '@/lib/utils';
import { auth } from '@clerk/nextjs';
import { getAuth, clerkClient } from "@clerk/nextjs/server";
import prisma from '@/lib/prisma';
import { render } from '@react-email/render';
import { SES } from '@aws-sdk/client-ses';
import { Sesemailtemplate } from '@/components/Ses-email-template';
import bcrypt from 'bcrypt';
import { rateLimit } from '@/lib/rateLimit';

const resend = new Resend(process.env.RESEND_API_KEY);

const ses = new SES({
  region: process.env.AWS_SES_REGION,
  credentials: {
    secretAccessKey: process.env.S3_UPLOAD_SECRET || '',
    accessKeyId: process.env.S3_UPLOAD_KEY || '',
  },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  const { userId } = auth();
  if (!userId) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }

  // Each send costs real email quota, so cap it per user.
  if (!rateLimit(`send:${userId}`, 20, 60 * 60 * 1000)) {
    return Response.json({ error: 'too many requests' }, { status: 429 });
  }

  const sender = process.env.Sender || 'resend.dev';
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'bad request' }, { status: 400 });
  }
  const { isPasswordVisible, isDownloadEnabled, email, fileId } = body ?? {};
  let password = body?.password;

  if (typeof email !== 'string' || email.length > 254 || !EMAIL_RE.test(email)) {
    return Response.json({ error: 'invalid email' }, { status: 400 });
  }
  if (typeof fileId !== 'string') {
    return Response.json({ error: 'invalid file' }, { status: 400 });
  }
  if (isPasswordVisible) {
    if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
      return Response.json({ error: 'invalid password' }, { status: 400 });
    }
    password = await bcrypt.hash(password, 10);
  } else {
    password = 'none';
  }

  try {
    const file = await prisma.file.findFirst({
      where: {
        userId: userId,
        id: fileId
      }
    })
    if (!file) {
      return Response.json({ error: 'not found' }, { status: 404 });
    }

    const sentfile = await prisma.send.create({
      data: {
        hasPassword: !!isPasswordVisible,
        password: password,
        isDownloadEnabled: !!isDownloadEnabled,
        recipientEmail: email,
        url: file.url,
        Key: file.key,
        name: file.name,

        fileId: fileId,
        userId: userId,
      }
    })
    const viewUrl = absoluteUrl(`/view/${sentfile.id}`);

    const user = await clerkClient.users.getUser(userId);

    // Assuming the primary email is the first email in the emailAddresses array
    const primaryEmail = user.emailAddresses[0].emailAddress;

    const emailHtml = render(Sesemailtemplate({ viewUrl, filename: file.name, senderemail: primaryEmail }));

    if (process.env.AWS_SES_REGION) {
      await ses.sendEmail({
        Source: sender,
        Destination: {
          ToAddresses: [email],
        },
        Message: {
          Subject: {
            Charset: 'UTF-8',
            Data: 'You have a new file ...',
          },
          Body: {
            Html: {
              Charset: 'UTF-8',
              Data: emailHtml
            },
          },
        },
      });
    } else {
      await resend.emails.send({
        from: sender,
        to: email,
        subject: 'You have a new file ...',
        react: EmailTemplate({ viewUrl, filename: file.name, senderemail: primaryEmail }, { steps: [], links: [] }),
      });
    }
    return Response.json({ success: true });
  } catch (error) {
    console.error('send failed', error);
    return Response.json({ error: 'internal server error' }, { status: 500 });
  }
}
