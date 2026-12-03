import { v4 as uuidv4 } from "uuid";

export const DOCUMENT_EXTENSIONS: Record<string, string> = {
    "application/pdf": ".pdf",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/vnd.ms-powerpoint": ".ppt",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
};

export const ALBUM_EXTENSIONS: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "video/mp4": ".mp4",
};

/** Build a server-controlled key owned by the given user, or null for an unsupported type. */
export function generateUploadKey(
    userId: string,
    fileType: unknown,
    allowed: Record<string, string>
): string | null {
    if (typeof fileType !== "string" || !Object.prototype.hasOwnProperty.call(allowed, fileType)) return null;
    return `uploads/${userId}/${uuidv4()}${allowed[fileType]}`;
}

/** True only for keys of the form uploads/<userId>/<file> with no path tricks. */
export function isOwnedKey(userId: string, key: unknown): key is string {
    if (typeof key !== "string") return false;
    const prefix = `uploads/${userId}/`;
    const rest = key.slice(prefix.length);
    return key.startsWith(prefix) && rest.length > 0 && !rest.includes("/") && !rest.includes("..");
}
