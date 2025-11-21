const mongoose = require('mongoose');
const TaxFiling = require('../models/TaxFiling');
const GroupRelief = require('../models/GroupRelief');
const ApiResponse = require('../utils/apiResponse');

// Create a new GroupRelief item
const create = async (req, res) => {
  try {
    const {
      taxFilingId,
      clientId,
      companyId,
      role,
      priority,
      taxIdentificationNumber,
      companyName,
      dateFrom,
      dateTo,
      amount,
    } = req.body;

    if (!role || priority === undefined || !taxIdentificationNumber || !companyName || !dateFrom || !dateTo || amount === undefined) {
      return ApiResponse.validationError(res, [{ msg: 'Missing required fields' }]);
    }

    let resolvedClientId = clientId;
    let resolvedTaxFilingId = taxFilingId;

    // Resolve company by company TIN for reference (optional)
    let resolvedCompanyId = companyId;
    let companyClientId;
    try {
      if (!resolvedCompanyId && taxIdentificationNumber) {
        const Company = require('../models/Company');
        const companyDoc = await Company.findOne({ taxNumber: taxIdentificationNumber }).select('_id clientId');
        if (companyDoc) {
          resolvedCompanyId = companyDoc._id;
          companyClientId = companyDoc.clientId;
        }
      }
    } catch (e) {
      console.error('Company resolution error:', e);
    }

    if (!resolvedClientId && companyClientId) {
      resolvedClientId = companyClientId;
    }

    // Resolve filing if needed: prefer provided taxFilingId, otherwise by clientId + year
    try {
      const yearGuess = new Date(dateTo || dateFrom).getFullYear();
      const isValidObjectId = (v) => {
        try { return new mongoose.Types.ObjectId(v) && String(new mongoose.Types.ObjectId(v)) === String(v); } catch { return false; }
      };
      if (!resolvedTaxFilingId || !isValidObjectId(resolvedTaxFilingId)) {
        if (resolvedClientId && isValidObjectId(resolvedClientId)) {
          const filing = await require('../models/TaxFiling')
            .findOne({ clientId: resolvedClientId, taxYear: yearGuess })
            .select('_id taxYear');
          if (!filing) {
            return ApiResponse.validationError(res, [{ msg: 'Tax filing not found for client and year' }]);
          }
          resolvedTaxFilingId = filing._id;
        } else {
          return ApiResponse.validationError(res, [{ msg: 'Provide a valid taxFilingId or company TIN that maps to a client with matching year' }]);
        }
      }
    } catch (e) {
      console.error('Tax filing resolution error:', e);
      return ApiResponse.internalError(res, 'Failed to resolve tax filing');
    }

    // Derive year from TaxFiling
    let year;
    try {
      const filing = await TaxFiling.findById(resolvedTaxFilingId).select('taxYear');
      if (filing) year = filing.taxYear;
    } catch {}

    const doc = await GroupRelief.create({
      taxFilingId: resolvedTaxFilingId,
      clientId: resolvedClientId,
      companyId: resolvedCompanyId,
      role,
      priority,
      taxIdentificationNumber,
      companyName,
      dateFrom,
      dateTo,
      amount,
      year,
      createdBy: req.user?.id,
    });

    return ApiResponse.created(res, doc, 'Group relief item created');
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({ success: false, message: 'Priority already used for this role in this tax filing' });
    }
    console.error('Create GroupRelief error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// List items by tax filing
const listByTaxFiling = async (req, res) => {
  try {
    const { taxFilingId, role, taxIdentificationNumber } = req.query;
    if (!taxFilingId) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId is required' }]);
    }
    const query = { taxFilingId: new mongoose.Types.ObjectId(taxFilingId) };
    if (role) query.role = role;
    if (taxIdentificationNumber) query.taxIdentificationNumber = taxIdentificationNumber;

    const items = await GroupRelief.find(query).sort({ priority: 1, createdAt: -1 });
    return ApiResponse.success(res, items, 'Group relief items');
  } catch (error) {
    console.error('List GroupRelief error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Update item by id
const update = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };

    // Resolve company by company TIN (optional)
    if (!updateData.companyId && updateData.taxIdentificationNumber) {
      try {
        const Company = require('../models/Company');
        const companyDoc = await Company.findOne({ taxNumber: updateData.taxIdentificationNumber }).select('_id clientId');
        if (companyDoc) {
          updateData.companyId = companyDoc._id;
          if (!updateData.clientId) updateData.clientId = companyDoc.clientId;
        }
      } catch (e) {
        console.error('Company resolution error (update):', e);
      }
    }

    // Resolve taxFilingId if provided invalid or missing but clientId present
    if (!updateData.taxFilingId && updateData.clientId) {
      try {
        const dt = updateData.dateTo || updateData.dateFrom || new Date();
        const yearGuess = new Date(dt).getFullYear();
        const filing = await require('../models/TaxFiling')
          .findOne({ clientId: updateData.clientId, taxYear: yearGuess })
          .select('_id taxYear');
        if (filing) updateData.taxFilingId = filing._id;
      } catch (e) {
        console.error('Tax filing resolution error (update):', e);
      }
    }

    // If filing updated, recompute year
    if (updateData.taxFilingId) {
      const filing = await TaxFiling.findById(updateData.taxFilingId).select('taxYear');
      if (filing) updateData.year = filing.taxYear;
    }

    const doc = await GroupRelief.findByIdAndUpdate(id, updateData, { new: true });
    if (!doc) return ApiResponse.notFound(res, 'GroupRelief');
    return ApiResponse.success(res, doc, 'Group relief item updated');
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({ success: false, message: 'Priority already used for this role in this tax filing' });
    }
    console.error('Update GroupRelief error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

// Delete item by id
const remove = async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await GroupRelief.findByIdAndDelete(id);
    if (!doc) return ApiResponse.notFound(res, 'GroupRelief');
    return ApiResponse.success(res, null, 'Group relief item deleted');
  } catch (error) {
    console.error('Delete GroupRelief error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

module.exports = { create, listByTaxFiling, update, remove };