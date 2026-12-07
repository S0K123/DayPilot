import mongoose from 'mongoose';
import { ALL_ACTIVITY_CATEGORIES } from '../data/activitiesDataset.js';

export const TASK_CATEGORIES = [...ALL_ACTIVITY_CATEGORIES, 'academic', 'personal'];

const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    done: { type: Boolean, default: false },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    category: {
      type: String,
      enum: TASK_CATEGORIES,
      default: 'personal',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'completed'],
      default: 'todo',
    },
    estimatedMinutes: {
      type: Number,
      min: 5,
      max: 480,
      default: 30,
    },
    dueDate: {
      type: String,
      default: null,
    },
    scheduledDate: {
      type: String,
      default: null,
      index: true,
    },
    startTime: {
      type: String,
      default: null,
    },
    endTime: {
      type: String,
      default: null,
    },
    source: {
      type: String,
      enum: ['manual', 'starter', 'discover', 'explore', 'ai_suggested'],
      default: 'manual',
    },
    subtasks: {
      type: [subtaskSchema],
      default: [],
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

taskSchema.index({ userId: 1, scheduledDate: 1, startTime: 1 });

export const Task = mongoose.model('Task', taskSchema);
