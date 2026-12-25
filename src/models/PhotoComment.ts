import mongoose, { Schema, Types } from 'mongoose';
import { VALID_PLAYERS, PlayerCode } from '@/models/Game';
import { PHOTO_COMMENT_MAX } from '@/constants/album';

// 사진 한 장에 달린 코멘트. 사진을 지우면 함께 지운다
export interface IPhotoComment {
  _id: Types.ObjectId;
  photoId: Types.ObjectId;
  albumId: Types.ObjectId;
  author: PlayerCode;
  content: string;
  createdAt: Date;
  editedAt?: Date;
}

const PhotoCommentSchema = new Schema<IPhotoComment>({
  photoId: { type: Schema.Types.ObjectId, required: true },
  albumId: { type: Schema.Types.ObjectId, required: true },
  author: { type: String, enum: VALID_PLAYERS, required: true },
  content: { type: String, required: true, maxlength: PHOTO_COMMENT_MAX },
  createdAt: { type: Date, default: Date.now },
  editedAt: { type: Date }
});

PhotoCommentSchema.index({ photoId: 1, createdAt: 1, _id: 1 });
PhotoCommentSchema.index({ createdAt: -1 });
PhotoCommentSchema.index({ albumId: 1 });

export default mongoose.models.PhotoComment || mongoose.model<IPhotoComment>('PhotoComment', PhotoCommentSchema);
