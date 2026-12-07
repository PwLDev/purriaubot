import { fileTypeFromBuffer } from "file-type";
import { request } from "undici";

import { USER_AGENT } from "./const.ts";

export async function getImageURL(url: string) {
    const img = await request(url, {
        method: "GET",
        headers: {
            "User-Agent": USER_AGENT,
        },
    });

    const buffer = Buffer.from(await img.body.arrayBuffer());
    const result = await fileTypeFromBuffer(buffer);
    if (!result) return "";

    return `data:${result.mime},base64:${buffer.toString("base64")}`;
}
