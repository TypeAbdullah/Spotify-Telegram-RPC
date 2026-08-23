import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  telegramId: { type: Number, required: true, unique: true },
  spotifyAccessToken: { type: String, required: true },
  spotifyRefreshToken: { type: String, required: true },
  tokenExpiry: { type: Date, required: true },
  activeRpcMessage: {
    chatId: { type: Number },
    messageId: { type: Number }
  }
});

export const User = mongoose.model('User', userSchema);

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not defined in environment variables");
  }
  await mongoose.connect(uri);
  console.log("Connected to MongoDB");
}
