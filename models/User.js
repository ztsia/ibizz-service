const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    maxlength: [50, 'First name cannot be more than 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    maxlength: [50, 'Last name cannot be more than 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false
  },
  role: {
    type: String,
    enum: ['admin', 'tax_preparer', 'client'],
    default: 'client'
  },
  phone: {
    type: String,
    match: [/^\+?[1-9]\d{1,14}$/, 'Please enter a valid phone number']
  },
  address: {
    address1: String,
    address2: String,
    address3: String,
    city: String,
    state: String,
    zipCode: String,
    country: {
      type: String,
      default: 'Malaysia'
    }
  },
  dateOfBirth: {
    type: Date
  },
  ssn: {
    type: String,
    match: [/^\d{3}-\d{2}-\d{4}$/, 'Please enter a valid SSN format (XXX-XX-XXXX)']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date
  },
  lastLoginIP: {
    type: String,
    default: null
  },
  resetPasswordToken: String,
  resetPasswordExpire: Date,
  // Tax Profile Fields
  taxAgentNo: {
    type: String,
    trim: true
  },
  taxAgentNric: {
    type: String,
    trim: true
  },
  position: {
    type: Number
  },
  tin: {
    type: String,
    trim: true
  },
  // Credit Control Fields
  creditBalance: {
    type: Number,
    default: 0,
    min: [0, 'Credit balance cannot be negative']
  },
  creditStatus: {
    type: String,
    enum: ['active', 'suspended', 'frozen'],
    default: 'active'
  },
  lastCreditUpdate: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full name
userSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Pre-save middleware to hash password
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    next();
  }

  const salt = await bcrypt.genSalt(parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Method to check password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Method to generate JWT token
userSchema.methods.getSignedJwtToken = function () {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured. Please set JWT_SECRET environment variable.');
  }
  return jwt.sign({ id: this._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};

// Method to generate password reset token
userSchema.methods.getResetPasswordToken = function () {
  const resetToken = crypto.randomBytes(20).toString('hex');

  this.resetPasswordToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  this.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // 10 minutes

  return resetToken;
};

// Method to check if user has sufficient credit
userSchema.methods.hasSufficientCredit = function (amount) {
  return this.creditBalance >= amount && this.creditStatus === 'active';
};

// Method to deduct credit
userSchema.methods.deductCredit = async function (amount, description = 'Credit deduction') {
  if (!this.hasSufficientCredit(amount)) {
    throw new Error('Insufficient credit balance');
  }

  this.creditBalance -= amount;
  this.lastCreditUpdate = new Date();

  // Create credit history record
  const UserCreditHistory = require('./UserCreditHistory');
  await UserCreditHistory.create({
    userId: this._id,
    transactionType: 'debit',
    amount: amount,
    description: description,
    balanceAfter: this.creditBalance
  });

  return await this.save();
};

// Method to add credit
userSchema.methods.addCredit = async function (amount, description = 'Credit addition') {
  this.creditBalance += amount;
  this.lastCreditUpdate = new Date();

  // Create credit history record
  const UserCreditHistory = require('./UserCreditHistory');
  await UserCreditHistory.create({
    userId: this._id,
    transactionType: 'credit',
    amount: amount,
    description: description,
    balanceAfter: this.creditBalance
  });

  return await this.save();
};

// Method to get available credit
userSchema.methods.getAvailableCredit = function () {
  return this.creditStatus === 'active' ? this.creditBalance : 0;
};

// Method to suspend credit
userSchema.methods.suspendCredit = async function (reason = 'Credit suspended') {
  this.creditStatus = 'suspended';
  this.lastCreditUpdate = new Date();

  // Create credit history record
  const UserCreditHistory = require('./UserCreditHistory');
  await UserCreditHistory.create({
    userId: this._id,
    transactionType: 'status_change',
    amount: 0,
    description: reason,
    balanceAfter: this.creditBalance,
    metadata: { newStatus: 'suspended' }
  });

  return await this.save();
};

// Method to activate credit
userSchema.methods.activateCredit = async function (reason = 'Credit activated') {
  this.creditStatus = 'active';
  this.lastCreditUpdate = new Date();

  // Create credit history record
  const UserCreditHistory = require('./UserCreditHistory');
  await UserCreditHistory.create({
    userId: this._id,
    transactionType: 'status_change',
    amount: 0,
    description: reason,
    balanceAfter: this.creditBalance,
    metadata: { newStatus: 'active' }
  });

  return await this.save();
};

// Virtual for credit balance display
userSchema.virtual('formattedCreditBalance').get(function () {
  if (this.creditBalance == null) {
    return '0.00';
  }
  return this.creditBalance.toFixed(2);
});

// Indexes for better query performance
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ creditStatus: 1 });
userSchema.index({ createdAt: -1 });
// Compound indexes for common queries
userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ email: 1, isActive: 1 });

module.exports = mongoose.model('User', userSchema);