# 🎧 Spotify Telegram RPC

![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)
![NodeJS](https://img.shields.io/badge/node.js-6DA55F?style=for-the-badge&logo=node.js&logoColor=white)
![Telegram](https://img.shields.io/badge/Telegram-2CA5E0?style=for-the-badge&logo=telegram&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-%234ea94b.svg?style=for-the-badge&logo=mongodb&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)

A beautiful and modern Telegram Bot built with `mtcute` that acts as a Spotify Rich Presence (RPC) in your groups. It smoothly updates a single message with your currently playing track instead of spamming the chat!

## ✨ Features
- **Live Now Playing**: Shows what you are currently listening to.
- **Smart Updates**: Edits the message gracefully when the song changes.
- **Top Tracks**: Use `/top` to see your most listened to songs.
- **Inline Search**: Type `@your_bot_name <song>` in any chat to search and share music!
- **Admin System**: Built-in `/broadcast` and `/stats` commands.

## 🚀 Setup Guide

### Prerequisites
1. [Node.js](https://nodejs.org/) (v16+)
2. [MongoDB](https://www.mongodb.com/atlas/database) Database
3. Telegram Bot Token from [@BotFather](https://t.me/botfather)
4. Telegram API ID & Hash from [my.telegram.org](https://my.telegram.org)
5. Spotify Developer App from [Spotify Dashboard](https://developer.spotify.com/dashboard)

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/TypeAbdullah/Spotify-Telegram-RPC.git
   cd Spotify-Telegram-RPC
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file based on `.env.example`:
   ```bash
   cp .env.example .env
   ```
4. Fill in your credentials in `.env`:
   - `BOT_TOKEN`: Your Telegram Bot Token
   - `API_ID` & `API_HASH`: Your Telegram API credentials
   - `ADMIN_ID`: Your Telegram User ID
   - `MONGODB_URI`: Your MongoDB connection string
   - `SPOTIFY_CLIENT_ID` & `SPOTIFY_CLIENT_SECRET`: Your Spotify API credentials
   - `SPOTIFY_REDIRECT_URI`: Set to `http://your-server-ip:3000/auth/spotify/callback`

5. Build and Start:
   ```bash
   npm run build
   npm start
   ```

## 🤖 Commands

**User Commands (DM)**
- `/start` - Login to Spotify

**Group Commands**
- `/rpc` - Start the Rich Presence live updater
- `/top` - Show your top Spotify tracks

**Admin Commands (DM Only)**
- `/stats` - View total registered users
- `/broadcast <msg>` - Send a message to all users
