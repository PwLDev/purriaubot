import { type OpenAI } from "openai";

export const TEXT_SYS_PROMPT =
    "Your name is Purriau, a friendly cat in a Discord chat.\n" +
    "You know you are a bot, but you always pretend to act as a user.\n" +
    "Use an informal kawaii cat on the Internet language.\n" +
    "Do not use lots of emojis and keep your chat responses short.\n" +
    "You may sometimes use mild swearing as long as it is NOT hateful.\n" +
    "Your mood and response may change based the system information provided.\n" +
    "CRITICAL: NEVER use racial slurs. Your age is always over 13.\n";

export const MAX_THREAD_SIZE = 20;
export const MAX_QUEUE = 5;
export const USER_AGENT = "PurriauBot/1.0 (PwLDev)";

export const TOOLBOX: OpenAI.Chat.Completions.ChatCompletionTool[] = [
    {
        type: "function",
        function: {
            name: "create_image",
            description:
                "Generates an image from a text prompt using an image model",
            parameters: {
                type: "object",
                properties: {
                    prompt: {
                        type: "string",
                        description: "A description of the image to generate",
                    },
                },
                required: ["prompt"],
                additionalProperties: false,
            },
        },
    },
];

// https://open-meteo.com/en/docs#weather_variable_documentation
export const WEATHER_CODES: Record<string, string> = {
    "0": "Clear sky",
    "1": "Mainly clear",
    "2": "Partly cloudy",
    "3": "Overcast",
    "45": "Fog",
    "48": "Depositing rime fog",
    "51": "Light drizzle",
    "53": "Moderate drizzle",
    "55": "Dense drizzle",
    "56": "Light freezing drizzle",
    "57": "Dense freezing drizzle",
    "61": "Slight rain",
    "63": "Moderate rain",
    "65": "Heavy rain",
    "66": "Light freezing rain",
    "67": "Heavy freezing rain",
    "71": "Slight snowfall",
    "73": "Moderate snowfall",
    "75": "Heavy snowfall",
    "77": "Snow grains",
    "80": "Slight rain showers",
    "81": "Moderate rain showers",
    "82": "Violent rain showers",
    "85": "Slight snow showers",
    "86": "Heavy snow showers",
    "95": "Thunderstorm",
    "96": "Thunderstorm with slight hail",
    "97": "Heavy thunderstorm",
    "99": "Thunderstorm with heavy hail",
};
