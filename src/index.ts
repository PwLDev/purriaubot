import "dotenv/config";
import { updateWeather, updateProviders } from "./gen.ts";
import discord from "./discord.ts";
import originChats from "./originchats.ts";

// Tasks
void updateProviders();
void updateWeather();

setInterval(updateWeather, 20 * 60 * 1000);
setInterval(updateProviders, 1 * 60 * 1000);

// Authenticate in Discord
if (process.env.DISCORD_TOKEN) {
    discord();
}

// Authenticate in originChats
if (process.env.ORIGIN_PASSWORD) {
    originChats();
}
