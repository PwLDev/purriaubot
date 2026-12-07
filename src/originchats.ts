import WebSocket from "ws";
import { ask, getThread } from "./gen.ts";

// OriginChats Client
export default function () {
    const client = new WebSocket("wss://origin.purriau.com");
    const user = "USR:local_purriaubot";

    // Authenticate
    client.on("open", () => {
        const auth = JSON.stringify({
            cmd: "login",
            username: "purriaubot",
            password: process.env.ORIGIN_PASSWORD,
            client: "originChats.js",
            device: "computer",
        });
        client.send(auth, console.error);
    });

    // Websocket frame listener
    client.on("message", async (data) => {
        const frame = JSON.parse(data.toString("utf-8"));

        if (frame.cmd == "message_new") {
            // Initial assertions
            if (frame.message.user == user) return;

            // Thread
            const name = "origin@" + frame.channel;
            const thread = getThread(name);

            const shouldReply: boolean =
                frame.message.content.includes(`<@${user}>`) ||
                (frame.message.reply_to && frame.message.reply_to.user == user);

            if (shouldReply) {
                // Check message reference
                if (frame.message.reply_to) {
                    const replied = frame.message.reply_to;
                    if (replied.user != user) {
                        thread.push({
                            role: "user",
                            content: `<${replied.user}> ${replied.preview}`,
                        });
                    }
                }

                // Now push this message to thread
                thread.push({
                    role: "user",
                    content: `<${frame.message.user}> ${frame.message.content}`,
                });

                await ask(thread, async ({ status, content, file }) => {
                    // Send typing
                    if (status == "process" && content == "thinking...") {
                        const payload = JSON.stringify({
                            cmd: "typing",
                            channel: frame.channel,
                        });
                        return client.send(payload);
                    }

                    const payload = JSON.stringify({
                        cmd: "message_new",
                        channel: frame.channel,
                        reply_to: frame.message.id,
                        content,
                    });
                    client.send(payload);
                });
            }
        }
    });

    // Hook SIGINT to graceful termination
    process.on("SIGINT", async () => {
        console.log("Shutting down originChats...");
        client.close();
    });
}
