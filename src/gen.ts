import { Collection } from "discord.js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OpenAI } from "openai";
import { fetch } from "undici";
import {
    MAX_QUEUE,
    MAX_THREAD_SIZE,
    TEXT_SYS_PROMPT,
    TOOLBOX,
    USER_AGENT,
    WEATHER_CODES,
} from "./const.js";

// ==== Types ====
interface ProviderInfo {
    instance: OpenAI; // This is defined at load time
    url: string;
    text?: string;
    image?: string;
    voice?: string;
}

interface AskUpdate {
    status: "process" | "error" | "done";
    content: string;
    file?: {
        name: string;
        buffer: Buffer;
    };
}

type AskCallback = (update: AskUpdate) => Promise<void> | void;

// Store current provider info
export const providers = new Collection<string, ProviderInfo>();
let queue = 0;
let currentWeather = "Unknown";

// ==== Threads ====
// Chat history is stored in so called threads, which differ per channel
// To avoid expensive processing we cap length at a specific size + 2 reserved segments
export const threads = new Collection<
    string,
    OpenAI.Chat.ChatCompletionMessageParam[]
>();

// Cross platform thread finder and initializer
export function getThread(
    name: string,
): OpenAI.Chat.ChatCompletionMessageParam[] {
    // Message 0 and 1 is reserved for prompt and system info respectively
    const thread: OpenAI.Chat.ChatCompletionMessageParam[] = threads.get(
        name,
    ) || [
        {
            role: "system",
            content: TEXT_SYS_PROMPT,
        },
    ];

    // Update system information
    const date = new Date().toLocaleString(undefined, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZoneName: "short",
    });
    thread[1] = {
        role: "user",
        content: `<SYSTEM INFO>\nCurrent date/time: ${date}\nWeather: ${currentWeather}`,
    };

    return thread;
}

// Cap and save canvas
export function saveThread(
    name: string,
    thread: OpenAI.Chat.ChatCompletionMessageParam[],
): void {
    if (thread.length > MAX_THREAD_SIZE) {
        // As segment 0 and 1 is reserved we strip beginning from 2
        const deleteCount = Math.max(1, thread.length - MAX_THREAD_SIZE);
        thread.splice(2, deleteCount);
    }
    threads.set(name, thread);
}

// ==== Cross platform LLM Ask ====
export async function ask(
    thread: OpenAI.Chat.ChatCompletionMessageParam[],
    callback: AskCallback,
) {
    // TODO: Queue and provider demand
    const provider = providers.first();
    if (!provider) {
        return callback({
            status: "error",
            content: "No provider available, try again in a minute",
        });
    }

    if (queue > MAX_QUEUE) {
        return callback({
            status: "error",
            content: "heeey you going too fast wait a sec pls >~<",
        });
    }

    queue++;
    try {
        callback({ status: "process", content: "thinking..." });
        const completion = await provider.instance.chat.completions.create({
            model: provider.text || "auto",
            messages: thread,
            tools: TOOLBOX,
            reasoning_effort: "low",
            stream: false,
        });

        queue--;
        const choice = completion.choices[0];
        if (!choice) {
            return callback({ status: "done", content: "idk what to say..." });
        }

        // TODO: improve tool logic
        if (choice.message.tool_calls) {
            console.log("[TOOL]", choice.message);
            const tool = choice.message.tool_calls[0];
            if (!tool || tool.type != "function") {
                return callback({
                    status: "error",
                    content: "i tried to use a tool but i forgot which...",
                });
            }

            let content = "No tools were executed, reply to the user as usual.";
            if (tool.function.name == "create_image") {
                content = await imagine(tool.function.arguments, callback);
            }

            // Add function result to thread
            thread.push({
                role: "tool",
                tool_call_id: tool.id,
                content,
            });

            // Ask again for a final response
            return await ask(thread, callback);
        } else {
            const content = choice.message.content || "meow";
            thread.push({ role: "assistant", content });
            return callback({ status: "done", content });
        }
    } catch (error) {
        queue--;
        console.error("[ASK ERROR]", error);
        return callback({
            status: "error",
            content: (error as Error).message,
        });
    }
}

// ==== Tools ====
async function imagine(input: string, callback: AskCallback): Promise<string> {
    // TODO: Queue and provider demand
    const { prompt } = JSON.parse(input);
    const provider = providers.find((k) => k.image);
    if (!provider) {
        return "No provider available for image generation, let the user know.";
    }

    console.log("[IMAGINE] Request", prompt);
    callback({
        status: "process",
        content: "🎨 cooking some slop real quick uwu...",
    });

    try {
        const gen = await provider.instance.images.generate({
            model: provider.image || "auto",
            prompt,
        });

        if (gen.data) {
            const result = gen.data[0];
            if (!result || !result.b64_json) {
                return "The image generation API did not return any image.";
            }

            callback({
                status: "process",
                content: "almost done...",
                file: {
                    name: "gen_" + Date.now().toString() + ".png",
                    buffer: Buffer.from(result.b64_json, "base64"),
                },
            });
            return "Image successfully generated. Don't call this tool again until next time.";
        } else {
            return "The image generation API did not return any image.";
        }
    } catch (error) {
        console.error("[IMAGINE] Error", error);
        return `A server error ocurred, let the user know about it. (${(error as Error).message})`;
    }
}

// ==== Info providers ====
export function updateProviders() {
    // If collection is empty, fill in for the first time
    if (providers.size <= 0) {
        const filePath = join(process.cwd(), "providers.json");
        const file = JSON.parse(readFileSync(filePath, { encoding: "utf8" }));
        const entries = Object.entries<ProviderInfo>(file);

        if (!entries || !entries[0]) {
            throw new Error("No AI providers found at all, this is required!");
        }

        for (const [name, provider] of entries) {
            const baseURL = provider["url"];
            const apiKey = process.env[name.toUpperCase() + "_KEY"];
            if (!baseURL) {
                console.warn(`Provider ${name} has no base URL, skipping`);
                continue;
            }
            if (!apiKey) {
                throw new Error(
                    `API Key not found for provider ${name}. ` +
                        `Please add the ${name.toUpperCase() + "_KEY"} environment variable`,
                );
            }

            provider.instance = new OpenAI({
                baseURL,
                apiKey,
                logLevel: "info",
            });

            providers.set(name, provider);
        }

        const loaded = Array.from(providers.keys()).join(", ");
        console.log(`Loaded ${providers.size} providers. (${loaded})`);
    }

    // TODO: update based on demand
}

export async function updateWeather() {
    if (!process.env["WEATHER_LOCATION"]) return;
    try {
        // No idea why openmeteo does not provide types for this API
        const geoURL = `https://geocoding-api.open-meteo.com/v1/search?name=${process.env["WEATHER_LOCATION"]}&count=1`;
        const geoRequest = await fetch(geoURL, {
            headers: {
                Accept: "application/json",
                "User-Agent": USER_AGENT,
            },
        });

        if (!geoRequest.ok) {
            return console.error(
                "Failed to fetch location from OpenMeteo: ",
                geoRequest.statusText,
            );
        }

        // Too lazy to type
        const geo = (await geoRequest.json()) as any;
        const latitude: number | undefined = geo["results"][0]["latitude"];
        const longitude: number | undefined = geo["results"][0]["longitude"];

        if (!latitude || !longitude) {
            return console.error(
                "Failed to find latitude or longitude from geolocation API!",
            );
        }

        const url =
            "https://api.open-meteo.com/v1/forecast" +
            `?latitude=${latitude}&longitude=${longitude}&current_weather=true&is_day=true`;
        const predictions = await fetch(url, {
            headers: {
                Accept: "application/json",
                "User-Agent": USER_AGENT,
            },
        });

        if (!predictions.ok) {
            return console.error(
                "Failed to fetch location from OpenMeteo: ",
                geoRequest.statusText,
            );
        }

        const weather = (await predictions.json()) as Record<string, any>;
        const time = weather["current_weather"]["is_day"] ? "day" : "night";
        const temperature: number = weather["current_weather"]["temperature"];
        const rawCode: number = weather["current_weather"]["weathercode"];
        const weatherCode =
            WEATHER_CODES[rawCode.toString() as keyof typeof WEATHER_CODES];

        currentWeather = `${temperature}°C - ${weatherCode} ${time}`;
        console.log("Current weather updated to", currentWeather);
    } catch (error) {
        console.error("Could not fetch weather information!\n", error);
    }
}
