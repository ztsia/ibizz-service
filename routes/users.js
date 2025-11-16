import express from 'express';
import {
  createUser,
  deleteUser,
  listUsers,
  loginUser,
  updateUser,
} from '../repository/UserRepository.js';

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
    res.status(201).json(transformUserToResponse(user));
  } catch (error) {
    next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await updateUser(id, req.body);
    res.json(transformUserToResponse(user));
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    await deleteUser(id);
    res.status(204).send();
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
    res.json({
      accessToken: `token-${user._id.toString()}`,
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



