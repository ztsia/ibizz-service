const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  getPersonsInCharge,
  getPersonInChargeById,
  createPersonInCharge,
  updatePersonInCharge,
  deletePersonInCharge,
} = require('../controllers/personInChargeController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/person-in-charge/{clientId}:
 *   get:
 *     summary: Get all persons in charge for a client
 *     tags: [Person In Charge]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *         description: Client ID
 *       - in: query
 *         name: includeInactive
 *         schema:
 *           type: boolean
 *         description: Include inactive persons (default false)
 *     responses:
 *       200:
 *         description: List of persons in charge
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/PersonInCharge'
 */
router.get('/:clientId', getPersonsInCharge);

/**
 * @swagger
 * /api/person-in-charge/detail/{id}:
 *   get:
 *     summary: Get a single person in charge by ID
 *     tags: [Person In Charge]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Person ID
 *     responses:
 *       200:
 *         description: Person in charge details
 *       404:
 *         description: Person not found
 */
router.get('/detail/:id', getPersonInChargeById);

/**
 * @swagger
 * /api/person-in-charge:
 *   post:
 *     summary: Create a new person in charge
 *     tags: [Person In Charge]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - clientId
 *               - name
 *               - identityType
 *               - idNumber
 *               - designation
 *             properties:
 *               clientId:
 *                 type: string
 *                 description: Client ID
 *               name:
 *                 type: string
 *                 description: Full name of the person
 *               identityType:
 *                 type: string
 *                 enum: [ic, passport]
 *                 description: Type of identity document
 *               idNumber:
 *                 type: string
 *                 description: Identity/Passport number
 *               designation:
 *                 type: string
 *                 description: Position/Role (e.g., Director, Tax Agent)
 *     responses:
 *       201:
 *         description: Person created successfully
 *       400:
 *         description: Validation error or duplicate entry
 */
router.post('/', authorize('admin', 'tax_preparer'), createPersonInCharge);

/**
 * @swagger
 * /api/person-in-charge/{id}:
 *   put:
 *     summary: Update a person in charge
 *     tags: [Person In Charge]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Person ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               identityType:
 *                 type: string
 *                 enum: [ic, passport]
 *               idNumber:
 *                 type: string
 *               designation:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Person updated successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Person not found
 */
router.put('/:id', authorize('admin', 'tax_preparer'), updatePersonInCharge);

/**
 * @swagger
 * /api/person-in-charge/{id}:
 *   delete:
 *     summary: Delete a person in charge
 *     tags: [Person In Charge]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Person ID
 *       - in: query
 *         name: hard
 *         schema:
 *           type: boolean
 *         description: Hard delete (permanent) if true, soft delete (deactivate) if false
 *     responses:
 *       200:
 *         description: Person deleted/deactivated successfully
 *       404:
 *         description: Person not found
 */
router.delete('/:id', authorize('admin', 'tax_preparer'), deletePersonInCharge);

module.exports = router;









