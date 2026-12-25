import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    isGlobal: {
      type: Boolean,
      default: false,
    },
    centerId: {
      type: String,
    },

    message: {
      type: String,
      required: true,
      trim: true,
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
    results: {
      total: {
        type: Number,
        required: true,
      },
      sent: {
        type: Number,
        required: true,
      },
      failed: {
        type: Number,
        required: true,
      },
      errors: [
        {
          email: String,
          error: String,
        },
      ],
    },
    testMode: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// Index pour améliorer les performances des requêtes
announcementSchema.index({ sentAt: -1 });
announcementSchema.index({ testMode: 1 });

const Announcement = mongoose.model('Announcement', announcementSchema);

export default Announcement;
