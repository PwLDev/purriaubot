import {
    AttachmentBuilder,
    Collection,
    Client,
    GatewayIntentBits,
    Message,
    Partials,
} from "discord.js";
import type OpenAI from "openai";

import { ask, getThread, saveThread } from "./gen.ts";
import { getImageURL } from "./util.ts";

// Temporary cooldown with last ask timestamp
const cooldownFactor = 6_000; // Per ask in milliseconds
const cooldowns = new Collection<string, number>();

export default function () {
    // Discord Client
    const client = new Client({
        allowedMentions: {
            parse: ["users"],
            repliedUser: true,
        },
        intents: [
            GatewayIntentBits.DirectMessages,
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent,
        ],
        partials: [Partials.Channel, Partials.Message, Partials.User],
    });

    client.on("clientReady", async (client) => {
        console.log("Logged in as " + client.user.tag);
    });

    client.on("messageCreate", async (message) => {
        // Initial assertions
        if (!client.user) return;
        if (message.author.id == client.user.id) return;

        // Handle cooldown
        const cooldown = cooldowns.get(message.author.id);
        if (cooldown && Date.now() < cooldown) return;
        cooldowns.set(message.author.id, Date.now() + cooldownFactor);

        // Thread
        const name = "discord@" + message.channelId;
        const thread = getThread(name);

        // Replace mentions with something that makes more sense
        const content = message.content.trim().replace(/<@\d+>/g, (match) => {
            const id = match.replace(/[^\d]/g, "");
            const user = client.users.cache.get(id);
            return `@${user ? user.displayName : "unknown-user"}`;
        });

        // If I get mentioned or someone DMs me
        if (message.channel.isDMBased() || message.mentions.has(client.user)) {
            // Push to thread if we referenced a message
            if (message.reference) {
                const ref = await message.fetchReference();
                if (ref.author.id != client.user.id) {
                    thread.push({
                        role: "user",
                        content: `<${ref.author.displayName}> ${ref.content}`,
                    });
                }
            }

            // Parse attachments else straight send
            if (message.attachments.size) {
                const prompt: OpenAI.Chat.ChatCompletionContentPart[] = [
                    {
                        type: "text",
                        text: `<${message.author.displayName}> ${content}`,
                    },
                ];

                for (const file of message.attachments.values()) {
                    const isValidFile = /.*\.(jpg|jpeg|png|gif|webp)/;
                    if (!isValidFile.test(file.name)) continue;

                    const url = await getImageURL(file.url);
                    prompt.push({
                        type: "image_url",
                        image_url: {
                            url,
                        },
                    });
                }

                thread.push({
                    role: "user",
                    content: prompt,
                });
            } else {
                thread.push({
                    role: "user",
                    content: `<${message.author.displayName}> ${content}`,
                });
            }

            const files: AttachmentBuilder[] = [];
            let msg: Message;

            await ask(thread, async ({ status, content, file }) => {
                if (status == "process" && content == "thinking...")
                    return await message.channel.sendTyping();
                if (file) {
                    files.push(
                        new AttachmentBuilder(file.buffer).setName(file.name),
                    );
                }

                if (msg) {
                    msg.edit({
                        content,
                        files: status == "process" ? [] : files,
                    });
                } else {
                    msg = await message.reply({
                        content,
                        files,
                    });
                }
            });

            saveThread(name, thread);
        }
    });

    // Hook SIGINT for graceful termination
    process.on("SIGINT", async () => {
        console.log("Shutting down Discord...");
        await client.destroy();
    });

    client.login(process.env.DISCORD_TOKEN);
}
