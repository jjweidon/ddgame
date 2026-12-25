import mongoose, { Schema, Types } from 'mongoose';
import { VALID_PLAYERS, PlayerCode } from '@/models/Game';

// 사진 한 장. R2 경로는 albums/{albumId}/{_id}/{display|thumb}.jpg
export interface IPhoto {
  _id: Types.ObjectId;
  albumId: Types.ObjectId;
  uploader: PlayerCode;
  width: number;
  height: number;
  bytes: number; // display + thumb 합계
  takenAt?: Date;
  sortAt: Date; // 촬영 시각, 없으면 업로드 시각
  createdAt: Date;
}

const PhotoSchema = new Schema<IPhoto>({
  albumId: { type: Schema.Types.ObjectId, required: true },
  uploader: { type: String, enum: VALID_PLAYERS, required: true },
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  bytes: { type: Number, required: true },
  takenAt: { type: Date },
  sortAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now }
});

PhotoSchema.index({ albumId: 1, sortAt: 1, _id: 1 });
PhotoSchema.index({ uploader: 1, createdAt: -1 });

export default mongoose.models.Photo || mongoose.model<IPhoto>('Photo', PhotoSchema);
