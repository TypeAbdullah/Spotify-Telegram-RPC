import { TelegramClient } from '@mtcute/node';
import * as dotenv from 'dotenv';
import { connectDB } from './database';
import { startSpotifyAuthServer } from './spotify';
import { setupBot } from './bot';
import { startRpcUpdater } from './rpcUpdater';
import { Dispatcher } from '@mtcute/dispatcher';

dotenv.config();

async function main() {
  if (!process.env.BOT_TOKEN) {
    throw new Error("BOT_TOKEN is missing in .env");
  }

  // Connect to DB
  await connectDB();

  // Start Auth Server
  await startSpotifyAuthServer();

  // Initialize Telegram Client
  const tg = new TelegramClient({
    // Using API keys from env
    apiId: parseInt(process.env.API_ID || "0"),
    apiHash: process.env.API_HASH || "",
    storage: 'my-bot.session'
  });

  // Attach dispatcher
  const dp = Dispatcher.for(tg);
  setupBot(dp);

  // Start client as Bot
  await tg.start({
    botToken: process.env.BOT_TOKEN,
  });
  
  console.log("Bot started!");

  // Set bot commands
  await tg.setMyCommands({
    commands: [
      { _: 'botCommand', command: 'start', description: 'Login to Spotify' },
      { _: 'botCommand', command: 'rpc', description: 'Start Spotify Rich Presence in group' },
      { _: 'botCommand', command: 'top', description: 'Show your top Spotify tracks' }
    ] as any
  });
  
  // Start the background updater
  startRpcUpdater(tg);
}

main().catch(console.error);
