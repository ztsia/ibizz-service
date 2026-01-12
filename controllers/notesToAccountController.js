const mongoose = require('mongoose');
const NotesToAccount = require('../models/NotesToAccount');
const NotesToAccountDetail = require('../models/NotesToAccountDetail');
const ApiResponse = require('../utils/apiResponse');
const NotesToAccountPdfService = require('../services/notesToAccountPdfService');

// Helper function to calculate and update parent summary
const updateParentSummary = async (taxFilingId, linkedItemId) => {
  const parent = await NotesToAccount.findOne({
    taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
    'linkedItem.id': linkedItemId,
  }).lean();
  
  if (!parent) return;
  
  const details = await NotesToAccountDetail.find({
    parentId: parent._id,
  }).lean();

  const summary = {
    totalS390: 0,
    totalS60F: 0,
    totalAmount: 0,
    notesCount: details.length,
  };

  details.forEach((detail) => {
    const amount = Number(detail.amount) || 0;
    const absorb = Number(detail.absorb) || 0;
    
    summary.totalAmount += amount;
    
    if (detail.s390) {
      summary.totalS390 += amount * (absorb / 100);
    }
    
    if (detail.s60f) {
      summary.totalS60F += amount * (absorb / 100);
    }
  });

  await NotesToAccount.findByIdAndUpdate(
    parent._id,
    {
      $set: {
        totalS390: summary.totalS390,
        totalS60F: summary.totalS60F,
        totalAmount: summary.totalAmount,
        notesCount: summary.notesCount,
        updatedAt: new Date(),
      },
    },
    { new: true }
  );

  return summary;
};

// Create or get parent, then create detail
const create = async (req, res) => {
  try {
    const {
      taxFilingId,
      date,
      payee,
      s390,
      s60f,
      absorb,
      amount,
      description,
      linkedItem,
      sequence,
    } = req.body;

    if (!taxFilingId || !linkedItem || !linkedItem.id) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId and linkedItem.id are required' }]);
    }

    // Ensure parent exists (create or get) using linkedItem.id
    let parent = await NotesToAccount.findOne({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
      'linkedItem.id': linkedItem.id,
    });

    if (!parent) {
      // Get max parent sequence for this tax filing
      const maxParent = await NotesToAccount.findOne(
        { taxFilingId: new mongoose.Types.ObjectId(taxFilingId) },
        { sequence: 1 }
      ).sort({ sequence: -1 });
      const parentSequence = maxParent ? (maxParent.sequence || 0) + 1 : 1;

      parent = await NotesToAccount.create({
        taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
        linkedItem: {
          id: linkedItem.id,
          description: linkedItem.description || '',
          amount: linkedItem.amount || 0,
          type: linkedItem.type || '',
        },
        totalS390: 0,
        totalS60F: 0,
        totalAmount: 0,
        notesCount: 0,
        sequence: parentSequence,
        createdBy: req.user?.id,
      });
    } else if (linkedItem) {
      // Update linkedItem if provided (especially description for standalone notes)
      parent.linkedItem = {
        id: linkedItem.id,
        description: linkedItem.description || parent.linkedItem.description || '',
        amount: linkedItem.amount !== undefined ? linkedItem.amount : parent.linkedItem.amount,
        type: linkedItem.type || parent.linkedItem.type || '',
      };
      parent.updatedBy = req.user?.id;
      await parent.save();
    }

    // Get max sequence for this parent
    let maxSequence = 0;
    if (sequence === undefined || sequence === null) {
      const maxDetail = await NotesToAccountDetail.findOne(
        { parentId: parent._id },
        { sequence: 1 }
      ).sort({ sequence: -1 });
      maxSequence = maxDetail ? (maxDetail.sequence || 0) + 1 : 1;
    } else {
      maxSequence = sequence;
    }

    // Create detail item
    const detail = await NotesToAccountDetail.create({
      parentId: parent._id,
      notesToAccountId: parent._id, // Set for easy aggregation by other models
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
      date: date || null,
      payee: payee || '',
      s390: s390 || false,
      s60f: s60f || false,
      absorb: absorb || 0,
      amount: amount || 0,
      description: description || '',
      sequence: maxSequence,
      createdBy: req.user?.id,
    });

    // Update parent summary
    await updateParentSummary(taxFilingId, linkedItem.id);

    // Return detail with parent info for compatibility
    const detailObj = detail.toObject();
    detailObj.linkedItem = parent.linkedItem;

    return ApiResponse.created(res, detailObj, 'Note to account detail created');
  } catch (error) {
    console.error('Create NotesToAccountDetail error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// List detail items with pagination and search
const list = async (req, res) => {
  try {
    const { taxFilingId, linkedItemId, page = 1, limit = 10, search, sortBy = 'sequence', sortOrder = 'asc' } = req.query;

    if (!taxFilingId) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId is required' }]);
    }

    let parent = null;
    let query = { taxFilingId: new mongoose.Types.ObjectId(taxFilingId) };
    
    if (linkedItemId) {
      // Get parent by linkedItem.id
      parent = await NotesToAccount.findOne({
        taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
        'linkedItem.id': linkedItemId,
      }).lean();
      
      if (parent) {
        query.parentId = parent._id;
      } else {
        // No parent found, return empty result
        return ApiResponse.success(res, {
          notes: [],
          pagination: {
            page: parseInt(page, 10),
            limit: parseInt(limit, 10),
            total: 0,
            totalPages: 0,
          },
        }, 'Notes to account details retrieved');
      }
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

    const [details, total] = await Promise.all([
      NotesToAccountDetail.find(query)
        .sort(sortOptions)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      NotesToAccountDetail.countDocuments(query),
    ]);

    // If no parent found from linkedItemId, try to find parent from detail's parentId
    if (!parent && details.length > 0) {
      const parentIds = [...new Set(details.map(d => d.parentId))];
      if (parentIds.length > 0) {
        parent = await NotesToAccount.findById(parentIds[0]).lean();
      }
    }

    // Add linkedItem from parent to each detail
    const notes = details.map(detail => ({
      ...detail,
      linkedItem: parent?.linkedItem || null,
    }));

    // ApiResponse.success returns { success: true, message: "...", items: data }
    return ApiResponse.success(res, {
      notes,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    }, 'Notes to account details retrieved');
  } catch (error) {
    console.error('List NotesToAccountDetail error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Get detail items by linkedItem.id
const listByItem = async (req, res) => {
  try {
    const { taxFilingId, linkedItemId } = req.query;

    if (!taxFilingId || !linkedItemId) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId and linkedItemId are required' }]);
    }

    // Get parent for linkedItem
    const parent = await NotesToAccount.findOne({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
      'linkedItem.id': linkedItemId,
    }).lean();

    if (!parent) {
      return ApiResponse.success(res, [], 'Notes to account details retrieved');
    }

    const details = await NotesToAccountDetail.find({
      parentId: parent._id,
    })
      .sort({ sequence: 1, createdAt: 1 })
      .lean();

    // Add linkedItem from parent to each detail
    const notes = details.map(detail => ({
      ...detail,
      linkedItem: parent.linkedItem || null,
    }));

    return ApiResponse.success(res, notes, 'Notes to account details retrieved');
  } catch (error) {
    console.error('List NotesToAccountDetail by item error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Get all parent records only (without details)
const listParents = async (req, res) => {
  try {
    const { taxFilingId } = req.query;

    if (!taxFilingId) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId is required' }]);
    }

    // Get all parents for this tax filing, sorted by sequence
    const parents = await NotesToAccount.find({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
    })
      .sort({ sequence: 1, createdAt: 1 })
      .lean();

    // Recalculate summaries for all parents to ensure they're up to date
    for (const parent of parents) {
      if (parent.linkedItem?.id) {
        await updateParentSummary(taxFilingId, parent.linkedItem.id);
      }
    }

    // Fetch updated parents after recalculation
    const updatedParents = await NotesToAccount.find({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
    })
      .sort({ sequence: 1, createdAt: 1 })
      .lean();

    // Transform to include id field from _id
    const parentsWithId = updatedParents.map(parent => ({
      ...parent,
      id: parent._id.toString(),
    }));

    return ApiResponse.success(res, parentsWithId, 'Notes to account parents retrieved');
  } catch (error) {
    console.error('List NotesToAccount parents error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Get all parents with their details (no grouping needed)
const listGrouped = async (req, res) => {
  try {
    const { taxFilingId } = req.query;

    if (!taxFilingId) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId is required' }]);
    }

    // Get all parents for this tax filing, sorted by sequence
    const parents = await NotesToAccount.find({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
    })
      .sort({ sequence: 1, createdAt: 1 })
      .lean();

    // Get all details for this tax filing, grouped by parent
    const parentIds = parents.map(p => p._id);
    const allDetails = await NotesToAccountDetail.find({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
      parentId: { $in: parentIds },
    })
      .sort({ sequence: 1, createdAt: 1 })
      .lean();

    // Group details by linkedItem.id and add linkedItem from parent
    const grouped = {};
    parents.forEach((parent) => {
      const key = parent.linkedItem.id;
      const details = allDetails.filter(d => d.parentId.toString() === parent._id.toString());
      
      // Add linkedItem from parent to each detail
      grouped[key] = details.map(detail => ({
        ...detail,
        linkedItem: parent.linkedItem || null,
      }));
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
    return ApiResponse.success(res, grouped, 'Notes to account with details retrieved');
  } catch (error) {
    console.error('List grouped NotesToAccount error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Update detail by id
const update = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };
    delete updateData._id;
    delete updateData.parentId;
    delete updateData.taxFilingId;
    delete updateData.notesToAccountId;
    delete updateData.createdAt;
    delete updateData.createdBy;

    updateData.updatedBy = req.user?.id;

    // If linkedItem is provided, update parent (especially description for standalone notes)
    const detail = await NotesToAccountDetail.findById(id);
    if (detail && updateData.linkedItem) {
      const parent = await NotesToAccount.findById(detail.parentId);
      if (parent) {
        parent.linkedItem = {
          id: updateData.linkedItem.id || parent.linkedItem.id,
          description: updateData.linkedItem.description !== undefined 
            ? updateData.linkedItem.description 
            : parent.linkedItem.description,
          amount: updateData.linkedItem.amount !== undefined 
            ? updateData.linkedItem.amount 
            : parent.linkedItem.amount,
          type: updateData.linkedItem.type || parent.linkedItem.type || '',
        };
        parent.updatedBy = req.user?.id;
        await parent.save();
      }
      delete updateData.linkedItem; // Don't update linkedItem in detail
    }
    
    // Note: sequence in updateData is for detail sequence, not parent sequence

    const doc = await NotesToAccountDetail.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!doc) {
      return ApiResponse.notFound(res, 'NotesToAccountDetail');
    }

    // Update parent summary - get parent to get linkedItem.id
    const parentForSummary = await NotesToAccount.findById(doc.parentId).lean();
    if (parentForSummary) {
      await updateParentSummary(doc.taxFilingId.toString(), parentForSummary.linkedItem.id);
    }

    // Get parent to include linkedItem in response
    const parent = await NotesToAccount.findById(doc.parentId).lean();
    const detailObj = doc.toObject();
    detailObj.linkedItem = parent?.linkedItem || null;

    return ApiResponse.success(res, detailObj, 'Note to account detail updated');
  } catch (error) {
    console.error('Update NotesToAccountDetail error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Delete detail by id
const remove = async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await NotesToAccountDetail.findByIdAndDelete(id);

    if (!doc) {
      return ApiResponse.notFound(res, 'NotesToAccountDetail');
    }

    // Update parent summary - get parent to get linkedItem.id
    const parentForSummary = await NotesToAccount.findById(doc.parentId).lean();
    if (parentForSummary) {
      await updateParentSummary(doc.taxFilingId.toString(), parentForSummary.linkedItem.id);
    }

    // If no more details, optionally delete parent (or keep it for linkedItem info)
    const remainingDetails = await NotesToAccountDetail.countDocuments({ parentId: doc.parentId });
    if (remainingDetails === 0) {
      await NotesToAccount.findByIdAndDelete(doc.parentId);
    }

    return ApiResponse.success(res, null, 'Note to account detail deleted');
  } catch (error) {
    console.error('Delete NotesToAccountDetail error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Reorder detail items (update sequence)
const reorder = async (req, res) => {
  try {
    const { taxFilingId, linkedItemId, noteIds } = req.body;

    if (!taxFilingId || !linkedItemId || !Array.isArray(noteIds)) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId, linkedItemId, and noteIds array are required' }]);
    }

    // Get parent first
    const parent = await NotesToAccount.findOne({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
      'linkedItem.id': linkedItemId,
    }).lean();

    if (!parent) {
      return ApiResponse.notFound(res, 'NotesToAccount parent');
    }

    // Update sequence for each detail
    const updatePromises = noteIds.map((noteId, index) =>
      NotesToAccountDetail.findByIdAndUpdate(
        noteId,
        { sequence: index + 1, updatedBy: req.user?.id },
        { new: true }
      )
    );

    await Promise.all(updatePromises);

    // Fetch updated details
    const details = await NotesToAccountDetail.find({
      parentId: parent._id,
    })
      .sort({ sequence: 1 })
      .lean();

    // Add linkedItem from parent to each detail
    const notes = details.map(detail => ({
      ...detail,
      linkedItem: parent.linkedItem || null,
    }));

    return ApiResponse.success(res, notes, 'Notes reordered');
  } catch (error) {
    console.error('Reorder NotesToAccountDetail error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Bulk delete detail items
const bulkDelete = async (req, res) => {
  try {
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return ApiResponse.validationError(res, [{ msg: 'ids array is required' }]);
    }

    // Get details before deletion to update parent summaries
    const detailsToDelete = await NotesToAccountDetail.find({
      _id: { $in: ids.map(id => new mongoose.Types.ObjectId(id)) },
    }).lean();

    const result = await NotesToAccountDetail.deleteMany({
      _id: { $in: ids.map(id => new mongoose.Types.ObjectId(id)) },
    });

    // Update parent summaries for affected items
    const affectedParents = new Set();
    detailsToDelete.forEach((detail) => {
      if (detail.parentId) {
        affectedParents.add(detail.parentId.toString());
      }
    });

    // Get parents and update summaries
    if (affectedParents.size > 0) {
      const parents = await NotesToAccount.find({
        _id: { $in: Array.from(affectedParents).map(id => new mongoose.Types.ObjectId(id)) },
      }).lean();

      await Promise.all(
        parents.map(parent =>
          updateParentSummary(parent.taxFilingId.toString(), parent.linkedItem.id)
        )
      );
    }

    // Clean up empty parents
    const parentIds = [...new Set(detailsToDelete.map(d => d.parentId))];
    for (const parentId of parentIds) {
      const remainingCount = await NotesToAccountDetail.countDocuments({ parentId });
      if (remainingCount === 0) {
        await NotesToAccount.findByIdAndDelete(parentId);
      }
    }

    return ApiResponse.success(res, { deletedCount: result.deletedCount }, 'Notes deleted');
  } catch (error) {
    console.error('Bulk delete NotesToAccountDetail error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Reorder parent NotesToAccount items (update parent sequence)
const reorderParents = async (req, res) => {
  try {
    const { taxFilingId, parentIds } = req.body;

    if (!taxFilingId || !Array.isArray(parentIds)) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId and parentIds array are required' }]);
    }

    // Update sequence for each parent
    const updatePromises = parentIds.map((parentId, index) =>
      NotesToAccount.findOneAndUpdate(
        {
          _id: new mongoose.Types.ObjectId(parentId),
          taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
        },
        { sequence: index + 1, updatedBy: req.user?.id },
        { new: true }
      )
    );

    await Promise.all(updatePromises);

    // Fetch updated parents
    const parents = await NotesToAccount.find({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
    })
      .sort({ sequence: 1 })
      .lean();

    return ApiResponse.success(res, parents, 'Parent notes reordered');
  } catch (error) {
    console.error('Reorder parent NotesToAccount error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Export Notes to Account as PDF
const exportPdf = async (req, res) => {
  try {
    const { taxFilingId } = req.query;

    if (!taxFilingId) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId is required' }]);
    }

    // Generate PDF
    const pdfBuffer = await NotesToAccountPdfService.generateNotesToAccountPdf(taxFilingId);

    if (!pdfBuffer || pdfBuffer.length === 0) {
      return ApiResponse.error(res, 'Failed to generate PDF', 500);
    }

    // Ensure pdfBuffer is a Buffer
    const buffer = Buffer.isBuffer(pdfBuffer) ? pdfBuffer : Buffer.from(pdfBuffer);

    // Set response headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Notes_to_Account_${taxFilingId}.pdf"`
    );
    res.setHeader('Content-Length', buffer.length);

    return res.send(buffer);
  } catch (error) {
    console.error('Export Notes to Account PDF error:', error);
    return ApiResponse.internalError(res, error.message || 'Internal server error');
  }
};

module.exports = {
  create,
  list,
  listByItem,
  listGrouped,
  listParents,
  update,
  remove,
  reorder,
  bulkDelete,
  reorderParents,
  exportPdf,
};

