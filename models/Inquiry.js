const mongoose = require('mongoose');

const inquirySchema = new mongoose.Schema(
  {
    inquiryRef: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    companyName: {
      type: String,
      default: '',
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
      maxlength: 100,
      index: true
    },
    phoneWhatsapp: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40
    },
    inquiryType: {
      type: String,
      enum: ['General Inquiry', 'Product Inquiry', 'Global Partnership Inquiry'],
      default: 'General Inquiry',
      index: true
    },
    productSlug: {
      type: String,
      default: '',
      trim: true,
      maxlength: 140
    },
    product: {
      type: String,
      default: '',
      trim: true,
      maxlength: 140,
      index: true
    },
    productCategory: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    },
    inquirySource: {
      type: String,
      default: 'contact-page',
      trim: true,
      maxlength: 80
    },
    requiredQuantity: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    },
    deliveryPort: {
      type: String,
      default: '',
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
      enum: ['New', 'Contacted', 'In Discussion', 'Completed', 'Closed', 'Reviewed', 'Quoted'],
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
    emailStatus: {
      type: String,
      enum: ['Pending', 'Sent', 'Failed'],
      default: 'Pending'
    },
    emailError: {
      type: String,
      default: '',
      maxlength: 400
    },
    emailLastAttemptAt: {
      type: Date,
      default: null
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
