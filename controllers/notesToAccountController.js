const mongoose = require('mongoose');
const NotesToAccount = require('../models/NotesToAccount');
const ApiResponse = require('../utils/apiResponse');

// Create a new note
const create = async (req, res) => {
  try {
    const {
      taxFilingId,
      itemIdOrKey,
      date,
      payee,
      s390,
      s60f,
      absorb,
      amount,
      description,
      deductionItems,
      linkedItem,
      sequence,
    } = req.body;

    if (!taxFilingId || !itemIdOrKey) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId and itemIdOrKey are required' }]);
    }

    // Get max sequence for this taxFilingId and itemIdOrKey
    let maxSequence = 0;
    if (sequence === undefined || sequence === null) {
      const maxNote = await NotesToAccount.findOne(
        { taxFilingId, itemIdOrKey },
        { sequence: 1 }
      ).sort({ sequence: -1 });
      maxSequence = maxNote ? (maxNote.sequence || 0) + 1 : 1;
    } else {
      maxSequence = sequence;
    }

    const doc = await NotesToAccount.create({
      taxFilingId,
      itemIdOrKey,
      date: date || null,
      payee: payee || '',
      s390: s390 || false,
      s60f: s60f || false,
      absorb: absorb || 0,
      amount: amount || 0,
      description: description || '',
      deductionItems: deductionItems || [],
      linkedItem: linkedItem || null,
      sequence: maxSequence,
      createdBy: req.user?.id,
    });

    return ApiResponse.created(res, doc, 'Note to account created');
  } catch (error) {
    console.error('Create NotesToAccount error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// List notes with pagination and search
const list = async (req, res) => {
  try {
    const { taxFilingId, itemIdOrKey, page = 1, limit = 10, search, sortBy = 'sequence', sortOrder = 'asc' } = req.query;

    if (!taxFilingId) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId is required' }]);
    }

    const query = { taxFilingId: new mongoose.Types.ObjectId(taxFilingId) };
    
    if (itemIdOrKey) {
      query.itemIdOrKey = itemIdOrKey;
    }

    // Search functionality
    if (search) {
      query.$or = [
        { payee: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    // Sorting
    const sortOptions = {};
    const validSortFields = ['sequence', 'date', 'payee', 'description', 'amount', 'absorb', 'createdAt', 'updatedAt'];
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'sequence';
    const sortDir = sortOrder === 'desc' ? -1 : 1;
    sortOptions[sortField] = sortDir;

    // Pagination
    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [notes, total] = await Promise.all([
      NotesToAccount.find(query)
        .sort(sortOptions)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      NotesToAccount.countDocuments(query),
    ]);

    // ApiResponse.success returns { success: true, message: "...", items: data }
    return ApiResponse.success(res, {
      notes,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    }, 'Notes to account retrieved');
  } catch (error) {
    console.error('List NotesToAccount error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Get notes grouped by itemIdOrKey
const listByItem = async (req, res) => {
  try {
    const { taxFilingId, itemIdOrKey } = req.query;

    if (!taxFilingId || !itemIdOrKey) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId and itemIdOrKey are required' }]);
    }

    const notes = await NotesToAccount.find({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
      itemIdOrKey,
    })
      .sort({ sequence: 1, createdAt: 1 })
      .lean();

    return ApiResponse.success(res, notes, 'Notes to account retrieved');
  } catch (error) {
    console.error('List NotesToAccount by item error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Get all notes grouped by itemIdOrKey for a tax filing
const listGrouped = async (req, res) => {
  try {
    const { taxFilingId } = req.query;

    if (!taxFilingId) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId is required' }]);
    }

    const notes = await NotesToAccount.find({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
    })
      .sort({ itemIdOrKey: 1, sequence: 1, createdAt: 1 })
      .lean();

    // Group by itemIdOrKey and sort each group by sequence
    const grouped = {};
    notes.forEach((note) => {
      const key = note.itemIdOrKey;
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(note);
    });

    // Sort each group by sequence to ensure proper order
    Object.keys(grouped).forEach((key) => {
      grouped[key].sort((a, b) => {
        const seqA = a.sequence || 0;
        const seqB = b.sequence || 0;
        if (seqA !== seqB) {
          return seqA - seqB;
        }
        // If sequences are equal, sort by createdAt
        return new Date(a.createdAt) - new Date(b.createdAt);
      });
    });

    // ApiResponse.success returns { success: true, message: "...", items: data }
    return ApiResponse.success(res, grouped, 'Notes to account grouped by item');
  } catch (error) {
    console.error('List grouped NotesToAccount error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Update note by id
const update = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };
    delete updateData._id;
    delete updateData.taxFilingId;
    delete updateData.createdAt;
    delete updateData.createdBy;

    updateData.updatedBy = req.user?.id;

    const doc = await NotesToAccount.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!doc) {
      return ApiResponse.notFound(res, 'NotesToAccount');
    }

    return ApiResponse.success(res, doc, 'Note to account updated');
  } catch (error) {
    console.error('Update NotesToAccount error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Delete note by id
const remove = async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await NotesToAccount.findByIdAndDelete(id);

    if (!doc) {
      return ApiResponse.notFound(res, 'NotesToAccount');
    }

    return ApiResponse.success(res, null, 'Note to account deleted');
  } catch (error) {
    console.error('Delete NotesToAccount error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Reorder notes (update sequence)
const reorder = async (req, res) => {
  try {
    const { taxFilingId, itemIdOrKey, noteIds } = req.body;

    if (!taxFilingId || !itemIdOrKey || !Array.isArray(noteIds)) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId, itemIdOrKey, and noteIds array are required' }]);
    }

    // Update sequence for each note
    const updatePromises = noteIds.map((noteId, index) =>
      NotesToAccount.findByIdAndUpdate(
        noteId,
        { sequence: index + 1, updatedBy: req.user?.id },
        { new: true }
      )
    );

    await Promise.all(updatePromises);

    // Fetch updated notes
    const notes = await NotesToAccount.find({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
      itemIdOrKey,
    })
      .sort({ sequence: 1 })
      .lean();

    return ApiResponse.success(res, notes, 'Notes reordered');
  } catch (error) {
    console.error('Reorder NotesToAccount error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Bulk delete notes
const bulkDelete = async (req, res) => {
  try {
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return ApiResponse.validationError(res, [{ msg: 'ids array is required' }]);
    }

    const result = await NotesToAccount.deleteMany({
      _id: { $in: ids.map(id => new mongoose.Types.ObjectId(id)) },
    });

    return ApiResponse.success(res, { deletedCount: result.deletedCount }, 'Notes deleted');
  } catch (error) {
    console.error('Bulk delete NotesToAccount error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

module.exports = {
  create,
  list,
  listByItem,
  listGrouped,
  update,
  remove,
  reorder,
  bulkDelete,
};

