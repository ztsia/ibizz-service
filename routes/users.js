import express from 'express';
import {
  createUser,
  deleteUser,
  listUsers,
  loginUser,
  updateUser,
} from '../repository/UserRepository.js';
import { User } from '../models/User.js';
import {
  addUserCreditHistory,
  listUserActionLogs,
  listUserCreditHistory,
  logUserAction,
} from '../repository/UserLogRepository.js';

const router = express.Router();

function transformUserToResponse(user) {
  return {
    id: user._id.toString(),
    name: user.name || '',
    email: user.email || '',
    contactNumber: user.contactNumber || '',
    role: user.role || '',
    status: user.status || 'ACTIVE',
    lastLoginTime: user.lastLoginTime,
      createdTime: user.createdAt,
    lastModifiedTime: user.updatedAt,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const {
      page = '1',
      pageSize = '10',
      name = '',
      email = '',
      contactNumber = '',
      role = '',
      status = '',
    } = req.query || {};

    const filters = {
      page: Number(page),
      pageSize: Number(pageSize),
    };

    if (name) filters.name = name;
    if (email) filters.email = email;
    if (contactNumber) filters.contactNumber = contactNumber;
    if (role) filters.role = role;
    if (status) filters.status = status;

    const result = await listUsers(filters);
    const items = result.items.map(transformUserToResponse);
    res.json({ items, total: result.total });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const user = await createUser(req.body);

    // Log actor's action (if available)
    if (req.currentUserId) {
      await logUserAction({
        userId: req.currentUserId,
        action: 'create_user',
        resource: 'user',
        details: { targetUserId: user._id.toString() },
      });
    }

    res.status(201).json(transformUserToResponse(user));
  } catch (error) {
    next(error);
  }
});

// Get single user by id
router.get('/:id', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(transformUserToResponse(user));
  } catch (error) {
    next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await updateUser(id, req.body);

    if (req.currentUserId) {
      await logUserAction({
        userId: req.currentUserId,
        action: 'update_user',
        resource: 'user',
        details: { targetUserId: id, changes: req.body },
      });
    }

    res.json(transformUserToResponse(user));
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    await deleteUser(id);

    if (req.currentUserId) {
      await logUserAction({
        userId: req.currentUserId,
        action: 'delete_user',
        resource: 'user',
        details: { targetUserId: id },
      });
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Reset user password (generate or accept provided password)
router.post('/:id/reset-password', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { password } = req.body || {};
    const newPassword =
      typeof password === 'string' && password.length >= 6
        ? password
        : Math.random().toString(36).slice(-10);

    const updated = await updateUser(id, { password: newPassword });

    await logUserAction({
      userId: req.currentUserId || id,
      action: 'reset_password',
      resource: 'user',
      details: { targetUserId: id },
    });

    res.json({
      user: transformUserToResponse(updated),
      temporaryPassword: newPassword,
    });
  } catch (error) {
    next(error);
  }
});

// Get user action logs
router.get('/:id/action-logs', async (req, res, next) => {
  try {
    const logs = await listUserActionLogs(req.params.id, { limit: 100 });
    res.json(logs);
  } catch (error) {
    next(error);
  }
});

// Get user credit history
router.get('/:id/credit-history', async (req, res, next) => {
  try {
    const history = await listUserCreditHistory(req.params.id, { limit: 100 });
    res.json(history);
  } catch (error) {
    next(error);
  }
});

// Add a credit history entry and update user credit balance/status
router.post('/:id/credit-history', async (req, res, next) => {
  try {
    const { id } = req.params;
    const entry = await addUserCreditHistory({
      userId: id,
      transactionType: req.body?.transactionType,
      amount: req.body?.amount,
      description: req.body?.description,
      creditStatus: req.body?.creditStatus,
      metadata: req.body?.metadata,
    });
    res.status(201).json(entry);
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const user = await loginUser({ email, password });

    // For now, return a simple access token placeholder
    const accessToken = `token-${user._id.toString()}`;

    // Log login event
    await logUserAction({
      userId: user._id.toString(),
      action: 'login',
      resource: 'auth',
      details: {},
    });

    res.json({
      accessToken,
      user: transformUserToResponse(user),
    });
  } catch (error) {
    if (error.status === 401) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    next(error);
  }
});

export default router;



