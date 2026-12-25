import mongoose, { Schema, Types } from 'mongoose';
import { VALID_PLAYERS, PlayerCode } from '@/models/Game';
import { PHOTO_TITLE_MAX, REACTION_KINDS, ReactionKind } from '@/constants/album';

export interface IPhotoReaction {
  player: PlayerCode;
  kind: ReactionKind;
  at: Date;
}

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
  title?: string;
  titledBy?: PlayerCode;
  reactions?: IPhotoReaction[]; // 사람당 1개
  commentCount?: number;
}

const PhotoSchema = new Schema<IPhoto>({
  albumId: { type: Schema.Types.ObjectId, required: true },
  uploader: { type: String, enum: VALID_PLAYERS, required: true },
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  bytes: { type: Number, required: true },
  takenAt: { type: Date },
  sortAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  title: { type: String, trim: true, maxlength: PHOTO_TITLE_MAX },
  titledBy: { type: String, enum: VALID_PLAYERS },
  reactions: {
    type: [
      {
        _id: false,
        player: { type: String, enum: VALID_PLAYERS, required: true },
        kind: { type: String, enum: REACTION_KINDS, required: true },
        at: { type: Date, required: true }
      }
    ],
    default: undefined
  },
  commentCount: { type: Number }
});

PhotoSchema.index({ albumId: 1, sortAt: 1, _id: 1 });
PhotoSchema.index({ uploader: 1, createdAt: -1 });
PhotoSchema.index({ createdAt: -1 });
PhotoSchema.index({ 'reactions.at': -1 });

export default mongoose.models.Photo || mongoose.model<IPhoto>('Photo', PhotoSchema);
