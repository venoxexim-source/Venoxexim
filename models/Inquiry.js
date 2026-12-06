const mongoose = require('mongoose');

const inquirySchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
      index: true
    },
    country: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    phoneWhatsapp: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40
    },
    product: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140
    },
    requiredQuantity: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    deliveryPort: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2500
    },
    status: {
      type: String,
      enum: ['New', 'Reviewed', 'Quoted', 'Closed'],
      default: 'New',
      index: true
    },
    adminNotes: {
      type: String,
      default: '',
      maxlength: 2000
    },
    submissionHash: {
      type: String,
      index: true
    },
    emailSent: {
      type: Boolean,
      default: false
    },
    ipHash: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

inquirySchema.index({ createdAt: -1 });

module.exports = mongoose.model('Inquiry', inquirySchema);
