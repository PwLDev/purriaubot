# PurriauBot
Your friendly cat partner in Discord and more!

## About
PurriauBot is a work in progress, kawaii-themed chatbot which takes role as a friendly and mischievous cat.

Inspired by [Rob](https://github.com/Dogo6647/rob) and [pacembot](https://forgejo.nishi.boats/pyrite-dev/pacembot), PurriauBot delivers an enjoyable and casual chatting experience where the user feels listened while being capable of interacting with useful tools using natural language.

PurriauBot is context aware and its mood and response changes based on it, which includes current local date and time of the host, current weather of the selected location (OpenMeteo) and the public username of the user who posted the message.

The codebase is meant to be portable and cross-platform, so expect to see PurriauBot in more platforms, currently PurriauBot can be found at:
- Discord ([Invite](https://discord.com/oauth2/authorize?client_id=768922181131304980))
- originChats (origin.purriau.com)

## Setup
You'll need [Node.js](https://node.js) 18+ or any JavaScript runtime that has support for Node APIs such as Bun or Deno.

Fill in the required environment variables copying the `.env.example` file and renaming the copy to `.env`, you may add or remove providers at `providers.json` depending on which you have access to. Afterwards, install the required dependencies, build and run!

```sh
npm install
npm run build
node .
```

To add a new provider append a new object in `providers.json`. Here's an example of a provider object, see the current providers for further details about provider input values.
```json
{
    "name": "exampleapi" // Required: name ID for provider, env key will be EXAMPLEAPI_KEY
    "url": "https://example.com/api/v1", // Required: base URL for OpenAI compat API
    "text": "glm-5.3-flash"
}
```

## License
MIT License.
Copyright (c) 2026 PwLDev
