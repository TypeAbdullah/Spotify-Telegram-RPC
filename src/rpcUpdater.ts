import { TelegramClient } from '@mtcute/node';
import { User } from './database';
import { getSpotifyApiForUser } from './spotify';

const POLL_INTERVAL_MS = 10000; // Update every 10 seconds

export function startRpcUpdater(client: TelegramClient) {
  setInterval(async () => {
    try {
      const usersWithActiveRpc = await User.find({ 'activeRpcMessage.chatId': { $exists: true } });

      for (const user of usersWithActiveRpc) {
        if (!user.activeRpcMessage || !user.activeRpcMessage.chatId || !user.activeRpcMessage.messageId) continue;
        
        const userApi = await getSpotifyApiForUser(user.telegramId);
        if (!userApi) continue;

        try {
          const currentTrack = await userApi.getMyCurrentPlayingTrack();
          
          if (!currentTrack.body || !currentTrack.body.item) {
            // Might be stopped.
            continue;
          }

          const item = currentTrack.body.item;
          if (item.type !== 'track') continue;
          
          const trackName = item.name;
          const artists = item.artists.map((a: any) => a.name).join(', ');
          const albumCover = item.album.images[0]?.url;
          const trackUrl = item.external_urls.spotify;
          const isPlaying = currentTrack.body.is_playing;

          // Build new caption
          const caption = `🎵 **${isPlaying ? 'Now Playing' : 'Paused'}**\n\n` +
                          `**Track:** [${trackName}](${trackUrl})\n` +
                          `**Artist:** ${artists}`;

          // Try to edit the message. mtcute will handle it if the content hasn't changed.
          // Wait, editMessageMedia to change the photo if album cover changed, but that might be complex.
          // For simplicity and speed, we can edit the text if we used text, but since we used sendPhoto,
          // we should use editMessageMedia.
          
          await client.editMessageMedia(
             {
               chatId: user.activeRpcMessage.chatId,
               message: user.activeRpcMessage.messageId
             },
             {
               type: 'photo',
               file: albumCover || 'https://developer.spotify.com/assets/branding-guidelines/icon3@2x.png'
             },
             {
               caption,
               parseMode: 'markdown',
               replyMarkup: {
                 type: 'inline',
                 buttons: [[
                   { type: 'url', text: 'Listen on Spotify', url: trackUrl }
                 ]]
               }
             }
          );
        } catch (e: any) {
          // If message is deleted, we should clear it from db to prevent errors
          if (e.message && e.message.includes('MESSAGE_ID_INVALID')) {
             user.activeRpcMessage = undefined;
             await user.save();
          } else {
             // Ignore "message is not modified" errors
             if (!e.message || !e.message.includes('MESSAGE_NOT_MODIFIED')) {
                 console.error(`Error updating RPC for user ${user.telegramId}:`, e);
             }
          }
        }
      }
    } catch (e) {
      console.error("Error in RPC updater loop:", e);
    }
  }, POLL_INTERVAL_MS);
}
