import mongoose from 'mongoose';
import Joi from 'joi';
import crypto from 'node:crypto';
import { User } from '../models/User.js';
import { logger } from '../logger.js';
import { dbOpHistogram } from '../metrics.js';

const userSchema = Joi.object({
  name: Joi.string().required(),
  email: Joi.string().email().required(),
  contactNumber: Joi.string().allow('').optional(),
  role: Joi.string().valid('Admin', 'Tax Agent').required(),
  status: Joi.string().valid('ACTIVE', 'INACTIVE').default('ACTIVE'),
  password: Joi.string().min(6).required(),
});

const updateUserSchema = Joi.object({
  name: Joi.string().optional(),
  email: Joi.string().email().optional(),
  contactNumber: Joi.string().allow('').optional(),
  role: Joi.string().valid('Admin', 'Tax Agent').optional(),
  status: Joi.string().valid('ACTIVE', 'INACTIVE').optional(),
  password: Joi.string().min(6).optional(),
});

function hashPassword(password) {
  const salt = 'ibizztax-static-salt';
  return crypto
    .createHash('sha256')
    .update(password + salt)
    .digest('hex');
}

export async function createUser(data) {
  const { error } = userSchema.validate(data);
  if (error) {
    throw Object.assign(new Error('Validation failed'), {
      status: 400,
      details: error.details,
    });
  }

  const session = await mongoose.startSession();
  try {
    const end = dbOpHistogram.startTimer({ op: 'create_user' });
    const result = await session.withTransaction(async () => {
      const existing = await User.findOne({ email: data.email })
        .session(session)
        .lean();
      if (existing) {
        throw Object.assign(new Error('Email already in use'), {
          status: 409,
        });
      }

      const doc = await User.create(
        [
          {
            name: data.name,
            email: data.email,
            contactNumber: data.contactNumber,
            role: data.role,
            status: data.status || 'ACTIVE',
            passwordHash: hashPassword(data.password),
          },
        ],
        { session },
      );

      logger.info('User created', {
        userId: doc[0]._id,
        email: doc[0].email,
      });
      return doc[0];
    });
    end();
    return result;
  } finally {
    await session.endSession();
  }
}

export async function listUsers(filters = {}) {
  const end = dbOpHistogram.startTimer({ op: 'list_users' });
  const query = {};

  if (filters.name) {
    query.name = { $regex: filters.name, $options: 'i' };
  }
  if (filters.email) {
    query.email = { $regex: filters.email, $options: 'i' };
  }
  if (filters.contactNumber) {
    query.contactNumber = { $regex: filters.contactNumber, $options: 'i' };
  }
  if (filters.role) {
    query.role = filters.role;
  }
  if (filters.status) {
    query.status = filters.status;
  }

  const page = Math.max(1, filters.page || 1);
  const pageSize = Math.max(1, Math.min(100, filters.pageSize || 10));
  const skip = (page - 1) * pageSize;

  const [items, total] = await Promise.all([
    User.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize).lean(),
    User.countDocuments(query),
  ]);

  end();
  return { items, total };
}

export async function updateUser(id, data) {
  const { error } = updateUserSchema.validate(data);
  if (error) {
    throw Object.assign(new Error('Validation failed'), {
      status: 400,
      details: error.details,
    });
  }

  const session = await mongoose.startSession();
  try {
    const end = dbOpHistogram.startTimer({ op: 'update_user' });
    const result = await session.withTransaction(async () => {
      if (!mongoose.isValidObjectId(id)) {
        throw Object.assign(new Error('User not found'), { status: 404 });
      }
      const user = await User.findById(id).session(session);
      if (!user) {
        throw Object.assign(new Error('User not found'), { status: 404 });
      }

      if (data.email && data.email !== user.email) {
        const existing = await User.findOne({ email: data.email })
          .session(session)
          .lean();
        if (existing) {
          throw Object.assign(new Error('Email already in use'), {
            status: 409,
          });
        }
      }

      if (data.password) {
        user.passwordHash = hashPassword(data.password);
      }

      if (data.name !== undefined) user.name = data.name;
      if (data.email !== undefined) user.email = data.email;
      if (data.contactNumber !== undefined)
        user.contactNumber = data.contactNumber;
      if (data.role !== undefined) user.role = data.role;
      if (data.status !== undefined) user.status = data.status;

      const saved = await user.save({ session });
      logger.info('User updated', { id });
      return saved;
    });
    end();
    return result;
  } finally {
    await session.endSession();
  }
}

export async function deleteUser(id) {
  const session = await mongoose.startSession();
  try {
    const end = dbOpHistogram.startTimer({ op: 'delete_user' });
    const result = await session.withTransaction(async () => {
      if (!mongoose.isValidObjectId(id)) {
        throw Object.assign(new Error('User not found'), { status: 404 });
      }
      const res = await User.findByIdAndDelete(id).session(session);
      if (!res) {
        throw Object.assign(new Error('User not found'), { status: 404 });
      }
      logger.info('User deleted', { id });
      return true;
    });
    end();
    return result;
  } finally {
    await session.endSession();
  }
}

export async function loginUser({ email, password }) {
  const end = dbOpHistogram.startTimer({ op: 'login_user' });
  try {
    const user = await User.findOne({ email }).lean();
    if (!user) {
      throw Object.assign(new Error('Invalid credentials'), { status: 401 });
    }
    const hashed = hashPassword(password);
    if (hashed !== user.passwordHash) {
      throw Object.assign(new Error('Invalid credentials'), { status: 401 });
    }

    await User.updateOne(
      { _id: user._id },
      { $set: { lastLoginTime: new Date() } },
    );

    return user;
  } finally {
    end();
  }
}


