import { TelegramClient } from '@mtcute/node';
import * as dotenv from 'dotenv';
import { connectDB } from './database';
import { startSpotifyAuthServer } from './spotify';
import { dp } from './bot';
import { startRpcUpdater } from './rpcUpdater';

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
    apiId: 0, // Using bot token doesn't strictly need these if we just use default, but mtcute might require dummy or test dc. 
    // Actually mtcute node requires apiId and apiHash even for bot tokens if it connects to MTProto.
    // Wait, let's use the simplest mtcute approach. We need apiId and apiHash from my.telegram.org.
    // For now we will assume the user has provided them or we can just use the public dummy ones (though not recommended for prod).
    // Let's add them to env.
    apiId: parseInt(process.env.API_ID || "0"),
    apiHash: process.env.API_HASH || "",
    storage: 'my-bot.session'
  });

  // Attach dispatcher
  dp.bindToClient(tg);

  // Start client as Bot
  await tg.start({
    botToken: process.env.BOT_TOKEN,
  });
  
  console.log("Bot started!");

  // Set bot commands
  await tg.setMyCommands([
    { command: 'start', description: 'Login to Spotify' },
    { command: 'rpc', description: 'Start Spotify Rich Presence in group' },
    { command: 'top', description: 'Show your top Spotify tracks' }
  ]);
  
  // Start the background updater
  startRpcUpdater(tg);
}

main().catch(console.error);
