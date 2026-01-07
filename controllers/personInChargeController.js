const mongoose = require('mongoose');
const PersonInChargeRepository = require('../repositories/PersonInChargeRepository');
const ApiResponse = require('../utils/apiResponse');

/**
 * Get all persons in charge for a client
 * @route GET /api/person-in-charge/:clientId
 */
const getPersonsInCharge = async (req, res) => {
  try {
    const { clientId } = req.params;
    const { includeInactive } = req.query;

    if (!clientId || !mongoose.Types.ObjectId.isValid(clientId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid clientId is required' }]);
    }

    const repo = new PersonInChargeRepository();
    
    let persons;
    if (includeInactive === 'true') {
      persons = await repo.getByClientId(clientId);
    } else {
      persons = await repo.getActiveByClientId(clientId);
    }

    return res.status(200).json({
      success: true,
      data: persons,
    });
  } catch (error) {
    console.error('Get persons in charge error:', error);
    return ApiResponse.internalError(res, 'Failed to retrieve persons in charge');
  }
};

/**
 * Get a single person in charge by ID
 * @route GET /api/person-in-charge/detail/:id
 */
const getPersonInChargeById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid person ID is required' }]);
    }

    const repo = new PersonInChargeRepository();
    const person = await repo.getById(id);

    if (!person) {
      return ApiResponse.notFound(res, 'Person in charge not found');
    }

    return res.status(200).json({
      success: true,
      data: person,
    });
  } catch (error) {
    console.error('Get person in charge by ID error:', error);
    return ApiResponse.internalError(res, 'Failed to retrieve person in charge');
  }
};

/**
 * Create a new person in charge
 * @route POST /api/person-in-charge
 */
const createPersonInCharge = async (req, res) => {
  try {
    const { clientId, name, identityType, idNumber, designation: rawDesignation } = req.body;

    // Normalize designation to string (defensive handling for non-string values)
    const designation = (rawDesignation !== null && rawDesignation !== undefined)
      ? String(rawDesignation)
      : '';

    // Validation
    const errors = [];
    if (!clientId || !mongoose.Types.ObjectId.isValid(clientId)) {
      errors.push({ msg: 'Valid clientId is required' });
    }
    if (!name || !name.trim()) {
      errors.push({ msg: 'Name is required' });
    }
    if (!identityType || !['ic', 'passport'].includes(identityType)) {
      errors.push({ msg: 'Identity type must be "ic" or "passport"' });
    }
    if (!idNumber || !idNumber.trim()) {
      errors.push({ msg: 'ID number is required' });
    }
    if (!designation || !designation.trim()) {
      errors.push({ msg: 'Designation is required' });
    }

    if (errors.length > 0) {
      return ApiResponse.validationError(res, errors);
    }

    const repo = new PersonInChargeRepository();
    
    const person = await repo.createPerson({
      clientId,
      name: name.trim(),
      identityType,
      idNumber: idNumber.trim(),
      designation: designation.trim(),
    });

    return res.status(201).json({
      success: true,
      message: 'Person in charge created successfully',
      data: person,
    });
  } catch (error) {
    console.error('Create person in charge error:', error);
    
    // Handle duplicate error
    if (error.message.includes('already exists')) {
      return ApiResponse.validationError(res, [{ msg: error.message }]);
    }
    
    return ApiResponse.internalError(res, 'Failed to create person in charge');
  }
};

/**
 * Update a person in charge
 * @route PUT /api/person-in-charge/:id
 */
const updatePersonInCharge = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, identityType, idNumber, designation: rawDesignation, isActive } = req.body;

    // Normalize designation to string if provided (defensive handling)
    const designation = (rawDesignation !== undefined)
      ? (rawDesignation !== null ? String(rawDesignation) : '')
      : undefined;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid person ID is required' }]);
    }

    // Validation for optional fields
    const errors = [];
    if (identityType !== undefined && !['ic', 'passport'].includes(identityType)) {
      errors.push({ msg: 'Identity type must be "ic" or "passport"' });
    }
    if (name !== undefined && !name.trim()) {
      errors.push({ msg: 'Name cannot be empty' });
    }
    if (idNumber !== undefined && !idNumber.trim()) {
      errors.push({ msg: 'ID number cannot be empty' });
    }
    if (designation !== undefined && !designation.trim()) {
      errors.push({ msg: 'Designation cannot be empty' });
    }

    if (errors.length > 0) {
      return ApiResponse.validationError(res, errors);
    }

    const repo = new PersonInChargeRepository();
    
    // Check if person exists
    const existingPerson = await repo.getById(id);
    if (!existingPerson) {
      return ApiResponse.notFound(res, 'Person in charge not found');
    }

    const updateData = {};
    if (name !== undefined) updateData.name = name.trim();
    if (identityType !== undefined) updateData.identityType = identityType;
    if (idNumber !== undefined) updateData.idNumber = idNumber.trim();
    if (designation !== undefined) updateData.designation = designation.trim();
    if (isActive !== undefined) updateData.isActive = isActive;

    const updatedPerson = await repo.updatePerson(id, updateData);

    return res.status(200).json({
      success: true,
      message: 'Person in charge updated successfully',
      data: updatedPerson,
    });
  } catch (error) {
    console.error('Update person in charge error:', error);
    
    // Handle duplicate error
    if (error.message.includes('already exists')) {
      return ApiResponse.validationError(res, [{ msg: error.message }]);
    }
    
    return ApiResponse.internalError(res, 'Failed to update person in charge');
  }
};

/**
 * Delete a person in charge
 * @route DELETE /api/person-in-charge/:id
 */
const deletePersonInCharge = async (req, res) => {
  try {
    const { id } = req.params;
    const { hard } = req.query;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid person ID is required' }]);
    }

    const repo = new PersonInChargeRepository();
    
    // Check if person exists
    const existingPerson = await repo.getById(id);
    if (!existingPerson) {
      return ApiResponse.notFound(res, 'Person in charge not found');
    }

    let result;
    if (hard === 'true') {
      // Hard delete - permanently remove from database
      result = await repo.deletePerson(id);
    } else {
      // Soft delete - just set isActive to false
      result = await repo.softDelete(id);
    }

    return res.status(200).json({
      success: true,
      message: hard === 'true' 
        ? 'Person in charge deleted permanently' 
        : 'Person in charge deactivated successfully',
      data: result,
    });
  } catch (error) {
    console.error('Delete person in charge error:', error);
    return ApiResponse.internalError(res, 'Failed to delete person in charge');
  }
};

module.exports = {
  getPersonsInCharge,
  getPersonInChargeById,
  createPersonInCharge,
  updatePersonInCharge,
  deletePersonInCharge,
};


