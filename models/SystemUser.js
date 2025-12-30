const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

/**
 * SystemUser Schema
 * Clean, unified schema for the system_users collection.
 * Replaces the legacy users collection with normalized field names.
 */
const systemUserSchema = new mongoose.Schema({
    // ═══════════════════════════════════════════════════════════════
    // CORE IDENTITY
    // ═══════════════════════════════════════════════════════════════
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        maxlength: [100, 'Name cannot exceed 100 characters']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Invalid email format']
    },

    // ═══════════════════════════════════════════════════════════════
    // AUTHENTICATION
    // ═══════════════════════════════════════════════════════════════
    password: {
        type: String,
        minlength: [6, 'Password must be at least 6 characters'],
        select: false
    },
    legacyPasswordHash: {
        type: String,
        select: false // SHA-256 hash from old system
    },

    // ═══════════════════════════════════════════════════════════════
    // ROLE & STATUS
    // ═══════════════════════════════════════════════════════════════
    role: {
        type: String,
        enum: ['admin', 'tax_preparer', 'client'],
        default: 'client'
    },
    isActive: {
        type: Boolean,
        default: true
    },

    // ═══════════════════════════════════════════════════════════════
    // CONTACT INFORMATION
    // ═══════════════════════════════════════════════════════════════
    phone: {
        type: String,
        trim: true
    },

    // ═══════════════════════════════════════════════════════════════
    // ADDRESS (Nested Object)
    // ═══════════════════════════════════════════════════════════════
    address: {
        address1: { type: String, default: '' },
        address2: { type: String, default: '' },
        address3: { type: String, default: '' },
        city: { type: String, default: '' },
        state: { type: String, default: '' },
        zipCode: { type: String, default: '' },
        country: { type: String, default: 'Malaysia' }
    },

    // ═══════════════════════════════════════════════════════════════
    // TAX PROFESSIONAL FIELDS
    // ═══════════════════════════════════════════════════════════════
    taxAgentNo: { type: String, trim: true },
    taxAgentNric: { type: String, trim: true },
    position: { type: Number },
    tin: { type: String, trim: true },

    // ═══════════════════════════════════════════════════════════════
    // CREDIT SYSTEM
    // ═══════════════════════════════════════════════════════════════
    creditBalance: { type: Number, default: 0, min: 0 },
    creditStatus: {
        type: String,
        enum: ['active', 'suspended', 'frozen'],
        default: 'active'
    },
    lastCreditUpdate: { type: Date, default: Date.now },

    // ═══════════════════════════════════════════════════════════════
    // AUDIT TRAILS
    // ═══════════════════════════════════════════════════════════════
    lastLogin: { type: Date },
    lastLoginIP: { type: String }


}, {
    timestamps: true, // createdAt, updatedAt
    collection: 'system_users',
    toJSON: {
        virtuals: true,
        transform: (doc, ret) => {
            ret.id = ret._id;
            delete ret._id;
            delete ret.__v;
            return ret;
        }
    },
    toObject: {
        virtuals: true,
        transform: (doc, ret) => {
            ret.id = ret._id;
            delete ret._id;
            delete ret.__v;
            return ret;
        }
    }
});

// ═══════════════════════════════════════════════════════════════
// INDEXES
// ═══════════════════════════════════════════════════════════════
systemUserSchema.index({ email: 1 }, { unique: true });
systemUserSchema.index({ role: 1 });
systemUserSchema.index({ isActive: 1 });
systemUserSchema.index({ creditStatus: 1 });

// ═══════════════════════════════════════════════════════════════
// PRE-SAVE HOOKS
// ═══════════════════════════════════════════════════════════════

// Hash password before saving
systemUserSchema.pre('save', async function (next) {
    // Only hash if password is modified
    if (!this.isModified('password') || !this.password) {
        return next();
    }

    try {
        const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 10;
        this.password = await bcrypt.hash(this.password, saltRounds);
        next();
    } catch (error) {
        next(error);
    }
});

// ═══════════════════════════════════════════════════════════════
// INSTANCE METHODS
// ═══════════════════════════════════════════════════════════════

/**
 * Compare password with stored hash
 * Supports both bcrypt passwords and legacy SHA-256 hashes
 */
systemUserSchema.methods.matchPassword = async function (enteredPassword) {
    // Try bcrypt first
    if (this.password) {
        return await bcrypt.compare(enteredPassword, this.password);
    }

    // Fallback to legacy SHA-256 comparison with static salt
    if (this.legacyPasswordHash) {
        const crypto = require('crypto');
        const salt = 'ibizztax-static-salt';
        const hash = crypto.createHash('sha256')
            .update(String(enteredPassword) + salt)
            .digest('hex');
        return hash === this.legacyPasswordHash;
    }

    return false;
};

/**
 * Generate signed JWT token
 */
systemUserSchema.methods.getSignedJwtToken = function () {
    return jwt.sign(
        { id: this._id, email: this.email, role: this.role },
        process.env.JWT_SECRET || 'default_secret',
        { expiresIn: process.env.JWT_EXPIRE || '30d' }
    );
};

/**
 * Add credit to user balance
 */
systemUserSchema.methods.addCredit = async function (amount) {
    if (amount <= 0) {
        throw new Error('Credit amount must be positive');
    }
    this.creditBalance += amount;
    this.lastCreditUpdate = new Date();
    return this.save();
};

/**
 * Deduct credit from user balance
 */
systemUserSchema.methods.deductCredit = async function (amount) {
    if (amount <= 0) {
        throw new Error('Deduction amount must be positive');
    }
    if (this.creditBalance < amount) {
        throw new Error('Insufficient credit balance');
    }
    this.creditBalance -= amount;
    this.lastCreditUpdate = new Date();
    return this.save();
};

/**
 * Check if user has sufficient credit
 */
systemUserSchema.methods.hasSufficientCredit = function (amount) {
    return this.creditStatus === 'active' && this.creditBalance >= amount;
};

/**
 * Suspend user credit
 */
systemUserSchema.methods.suspendCredit = async function (reason) {
    this.creditStatus = 'suspended';
    this.lastCreditUpdate = new Date();
    return this.save();
};

// ═══════════════════════════════════════════════════════════════
// STATIC METHODS
// ═══════════════════════════════════════════════════════════════

/**
 * Find user by email with password included
 */
systemUserSchema.statics.findByEmailWithPassword = function (email) {
    return this.findOne({ email: email.toLowerCase() }).select('+password +legacyPasswordHash');
};

module.exports = mongoose.model('SystemUser', systemUserSchema);
