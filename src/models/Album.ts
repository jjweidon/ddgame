import mongoose, { Schema, Types } from 'mongoose';
import { VALID_PLAYERS, PlayerCode } from '@/models/Game';

// 사진첩 앨범. 사진 파일은 R2에, 여기는 메타데이터만
export interface IAlbum {
  _id?: Types.ObjectId;
  title: string;
  date: string; // YYYY-MM-DD (모임일)
  description?: string;
  coverPhotoId?: Types.ObjectId;
  createdBy: PlayerCode;
  photoCount: number;
  createdAt: Date;
}

const AlbumSchema = new Schema<IAlbum>({
  title: { type: String, required: true, trim: true, maxlength: 50 },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  description: { type: String, trim: true, maxlength: 200 },
  coverPhotoId: { type: Schema.Types.ObjectId },
  createdBy: { type: String, enum: VALID_PLAYERS, required: true },
  photoCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

AlbumSchema.index({ date: -1, createdAt: -1 });

export default mongoose.models.Album || mongoose.model<IAlbum>('Album', AlbumSchema);
