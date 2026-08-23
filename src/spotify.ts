import express from 'express';
import SpotifyWebApi from 'spotify-web-api-node';
import { User } from './database';

export const spotifyApi = new SpotifyWebApi({
  clientId: process.env.SPOTIFY_CLIENT_ID,
  clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
  redirectUri: process.env.SPOTIFY_REDIRECT_URI
});

const app = express();

app.get('/auth/spotify/callback', async (req, res) => {
  const code = req.query.code as string;
  const state = req.query.state as string;

  if (!code || !state) {
    return res.status(400).send("Missing code or state (Telegram ID).");
  }

  const telegramId = parseInt(state);

  try {
    const data = await spotifyApi.authorizationCodeGrant(code);
    const { access_token, refresh_token, expires_in } = data.body;

    const expiryDate = new Date();
    expiryDate.setSeconds(expiryDate.getSeconds() + expires_in);

    await User.findOneAndUpdate(
      { telegramId },
      {
        spotifyAccessToken: access_token,
        spotifyRefreshToken: refresh_token,
        tokenExpiry: expiryDate
      },
      { upsert: true, new: true }
    );

    res.send("Authentication successful! You can now return to Telegram and start the RPC.");
  } catch (error) {
    console.error("Error during Spotify authentication:", error);
    res.status(500).send("Authentication failed. Please try again.");
  }
});

export async function startSpotifyAuthServer() {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Spotify auth server listening on port ${port}`);
  });
}

export async function getSpotifyApiForUser(telegramId: number): Promise<SpotifyWebApi | null> {
  const user = await User.findOne({ telegramId });
  if (!user) return null;

  const userSpotifyApi = new SpotifyWebApi({
    clientId: process.env.SPOTIFY_CLIENT_ID,
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
    redirectUri: process.env.SPOTIFY_REDIRECT_URI,
    accessToken: user.spotifyAccessToken,
    refreshToken: user.spotifyRefreshToken
  });

  if (new Date() >= user.tokenExpiry) {
    try {
      const data = await userSpotifyApi.refreshAccessToken();
      const { access_token, expires_in, refresh_token } = data.body;
      
      const newExpiry = new Date();
      newExpiry.setSeconds(newExpiry.getSeconds() + expires_in);

      user.spotifyAccessToken = access_token;
      user.tokenExpiry = newExpiry;
      if (refresh_token) {
        user.spotifyRefreshToken = refresh_token;
        userSpotifyApi.setRefreshToken(refresh_token);
      }
      userSpotifyApi.setAccessToken(access_token);
      
      await user.save();
    } catch (e) {
      console.error("Failed to refresh token for user", telegramId, e);
      return null;
    }
  }

  return userSpotifyApi;
}
