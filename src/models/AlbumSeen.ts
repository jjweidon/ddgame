import mongoose, { Schema } from 'mongoose';
import { VALID_PLAYERS, PlayerCode } from '@/models/Game';

// 사람별로 새 소식을 어디까지 읽었는지
export interface IAlbumSeen {
  player: PlayerCode;
  seenAt: Date;
}

const AlbumSeenSchema = new Schema<IAlbumSeen>({
  player: { type: String, enum: VALID_PLAYERS, required: true, unique: true },
  seenAt: { type: Date, required: true }
});

export default mongoose.models.AlbumSeen || mongoose.model<IAlbumSeen>('AlbumSeen', AlbumSeenSchema);
