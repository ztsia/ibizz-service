const mongoose = require('mongoose')

const FAHPCAJobSchema = new mongoose.Schema({
  fileId: { type: String, required: true, unique: true, index: true },
  status: { type: String, required: true, default: 'uploaded' },
  progress: { type: Number, default: 0 },
  currentStep: { type: String, default: '' },
  fileName: { type: String },
  fileSize: { type: Number },
  uploadedAt: { type: Date },
  completedAt: { type: Date },
  resultPath: { type: String },
  error: { type: String },
}, { timestamps: true })

module.exports = mongoose.models.FAHPCAJob || mongoose.model('FAHPCAJob', FAHPCAJobSchema)

