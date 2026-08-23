import { Dispatcher, filters } from '@mtcute/dispatcher';
import { TelegramClient } from '@mtcute/node';
import { spotifyApi, getSpotifyApiForUser } from './spotify';
import { User } from './database';

export function setupBot(dp: Dispatcher) {
  dp.onNewMessage(filters.and(filters.chat('user'), filters.command('start')), async (msg: any) => {
    const scopes = ['user-read-currently-playing', 'user-read-playback-state', 'user-top-read'];
    const state = msg.sender.id.toString();
    
    const authUrl = spotifyApi.createAuthorizeURL(scopes, state);

    await msg.replyText(
      `🎧 **Welcome to Spotify RPC Bot!**\n\n` +
      `To start showing your currently playing tracks in groups, you need to link your Spotify account.\n\n` +
      `[Click here to login securely with Spotify](${authUrl})`,
      {
        parseMode: 'markdown',
        disableWebPreview: true
      }
    );
  });

  dp.onNewMessage(filters.and(filters.chat(['group', 'supergroup'] as any), filters.command('rpc')), async (msg: any) => {
    const userId = msg.sender.id;
    const user = await User.findOne({ telegramId: userId });

    if (!user || !user.spotifyAccessToken) {
      await msg.replyText("❌ You haven't linked your Spotify account. Please DM me to login!");
      return;
    }

    const userApi = await getSpotifyApiForUser(userId);
    if (!userApi) {
      await msg.replyText("❌ Failed to authenticate with Spotify. Please try logging in again in DM.");
      return;
    }

    try {
      const currentTrack = await userApi.getMyCurrentPlayingTrack();
      
      if (!currentTrack.body || !currentTrack.body.item) {
        await msg.replyText("❌ You are not playing any song right now.");
        return;
      }

      const item = currentTrack.body.item;
      // Type narrowing since item could be an episode or track
      if (item.type !== 'track') {
         await msg.replyText("❌ You are playing a podcast episode. Podcasts are not supported yet.");
         return;
      }
      
      const trackName = item.name;
      const artists = item.artists.map((a: any) => a.name).join(', ');
      const albumCover = item.album.images[0]?.url;
      const trackUrl = item.external_urls.spotify;
      const isPlaying = currentTrack.body.is_playing;

      const caption = `🎵 **${isPlaying ? 'Now Playing' : 'Paused'}**\n\n` +
                      `**Track:** [${trackName}](${trackUrl})\n` +
                      `**Artist:** ${artists}`;

      const sentMsg = await msg.client.sendPhoto(msg.chat.id, albumCover || 'https://developer.spotify.com/assets/branding-guidelines/icon3@2x.png', {
        caption,
        parseMode: 'markdown',
        replyMarkup: {
          type: 'inline',
          buttons: [[
            { type: 'url', text: 'Listen on Spotify', url: trackUrl } as any
          ]]
        } as any
      });

      user.activeRpcMessage = {
        chatId: msg.chat.id,
        messageId: sentMsg.id
      };
      await user.save();

    } catch (e) {
      console.error("Error fetching current track:", e);
      await msg.replyText("❌ Failed to fetch your current track.");
    }
  });

  dp.onNewMessage(filters.and(filters.chat('user'), filters.command('stats')), async (msg: any) => {
    if (msg.sender.id.toString() !== process.env.ADMIN_ID) {
      return;
    }
    const count = await User.countDocuments();
    await msg.replyText(`📊 **Total Users:** ${count}`, { parseMode: 'markdown' });
  });

  dp.onNewMessage(filters.and(filters.chat('user'), filters.command('broadcast')), async (msg: any) => {
    if (msg.sender.id.toString() !== process.env.ADMIN_ID) {
      return;
    }
    const text = msg.text.replace('/broadcast ', '').trim();
    if (!text || text === '/broadcast') {
      await msg.replyText("❌ Usage: `/broadcast <message>`", { parseMode: 'markdown' });
      return;
    }
    
    const users = await User.find({});
    let sent = 0;
    let failed = 0;
    
    await msg.replyText("⏳ Broadcasting message...");
    
    for (const user of users) {
      try {
        await msg.client.sendText(user.telegramId, `📢 **Broadcast Message**\n\n${text}`, { parseMode: 'markdown' });
        sent++;
      } catch (e) {
        failed++;
      }
      // Simple sleep to avoid flood limits
      await new Promise(r => setTimeout(r, 100));
    }
    
    await msg.replyText(`✅ **Broadcast Complete**\nSent: ${sent}\nFailed: ${failed}`, { parseMode: 'markdown' });
  });

  dp.onNewMessage(filters.and(filters.chat(['group', 'supergroup', 'user'] as any), filters.command('top')), async (msg: any) => {
    const userId = msg.sender.id;
    const userApi = await getSpotifyApiForUser(userId);
    
    if (!userApi) {
      await msg.replyText("❌ You haven't linked your Spotify account. Please DM me to login!");
      return;
    }

    try {
      const topTracks = await userApi.getMyTopTracks({ limit: 5 });
      if (!topTracks.body.items.length) {
        await msg.replyText("❌ Not enough data to show your top tracks.");
        return;
      }

      let text = `🏆 **Your Top 5 Tracks**\n\n`;
      topTracks.body.items.forEach((track, i) => {
        const artists = track.artists.map((a: any) => a.name).join(', ');
        text += `${i + 1}. [${track.name}](${track.external_urls.spotify}) - ${artists}\n`;
      });

      await msg.replyText(text, { parseMode: 'markdown', disableWebPreview: true });
    } catch (e) {
      console.error("Error fetching top tracks:", e);
      await msg.replyText("❌ Failed to fetch your top tracks.");
    }
  });

  dp.onInlineQuery(filters.any, async (query: any) => {
    const text = query.query.trim();
    if (!text) return;

    const userApi = await getSpotifyApiForUser(query.sender.id);
    if (!userApi) {
      await query.answer({
        results: [],
        switchPm: {
          text: 'Login to Spotify first',
          parameter: 'start'
        }
      });
      return;
    }

    try {
      const res = await userApi.searchTracks(text, { limit: 5 });
      const tracks = res.body.tracks?.items || [];
      
      const results = tracks.map((track) => {
        const artists = track.artists.map((a: any) => a.name).join(', ');
        const albumCover = track.album.images[0]?.url;
        const trackUrl = track.external_urls.spotify;

        return {
          type: 'article' as const,
          id: track.id,
          title: track.name,
          description: artists,
          thumb: albumCover,
          message: {
            text: `🎵 **[${track.name}](${trackUrl})**\n👤 **Artist:** ${artists}`,
            parseMode: 'markdown' as const
          },
          replyMarkup: {
            type: 'inline' as const,
            buttons: [[
              { type: 'url' as const, text: 'Listen on Spotify', url: trackUrl } as any
            ]]
          } as any
        };
      });

      await query.answer({ results });
    } catch (e) {
      console.error("Inline query error:", e);
    }
  });
}
