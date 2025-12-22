const FixedAsset = require('../models/FixedAsset');
const HirePurchase = require('../models/HirePurchase');
const CapitalAllowance = require('../models/CapitalAllowance');
const mongoose = require('mongoose');

/**
 * Create Fixed Assets, Hire Purchase, and Capital Allowance records from AI extraction
 * @route POST /api/fixed-assets-ai/create
 * @body {Array} fixedAssets - Fixed Assets to create
 * @body {Array} hirePurchaseAssets - Hire Purchase assets to create
 * @body {Array} capitalAllowanceAssets - Capital Allowance assets to create
 * @body {string} taxFilingId - Tax filing ID
 * @body {string} clientId - Client ID
 */
async function createFixedAssetsRecords(req, res) {
  try {
    const { fixedAssets, hirePurchaseAssets, capitalAllowanceAssets, taxFilingId, clientId } = req.body;

    if (!taxFilingId || !clientId) {
      return res.status(400).json({
        success: false,
        error: 'Tax filing ID and client ID are required',
      });
    }

    // Convert to ObjectId if they're strings
    const taxFilingObjectId = mongoose.Types.ObjectId.isValid(taxFilingId) 
      ? new mongoose.Types.ObjectId(taxFilingId) 
      : taxFilingId;
    const clientObjectId = mongoose.Types.ObjectId.isValid(clientId) 
      ? new mongoose.Types.ObjectId(clientId) 
      : clientId;

    console.log('Creating Fixed Assets records', {
      taxFilingId: taxFilingObjectId.toString(),
      clientId: clientObjectId.toString(),
      fixedAssetsCount: fixedAssets?.length || 0,
      hpAssetsCount: hirePurchaseAssets?.length || 0,
      caAssetsCount: capitalAllowanceAssets?.length || 0,
    });

    const createdRecords = {
      fixedAssets: [],
      hirePurchaseAssets: [],
      capitalAllowanceAssets: [],
    };

    // Create Fixed Assets
    if (fixedAssets && Array.isArray(fixedAssets)) {
      for (const asset of fixedAssets) {
        try {
          const faRecord = new FixedAsset({
            taxFilingId: taxFilingObjectId,
            clientId: clientObjectId,
            description: asset.description || '',
            assetType: asset.assetType || 'Plant & Machinery',
            yearAcquired: asset.yearAcquired || new Date().getFullYear(),
            dateAcquired: asset.dateAcquired || '',
            depreciationRate: asset.depreciationRate || 20,
            remarks: asset.remarks || '',
            costBF: asset.costBF || 0,
            costAddition: asset.costAddition || asset.amount || 0,
            costDisposal: asset.costDisposal || 0,
            costCF: (asset.costBF || 0) + (asset.costAddition || asset.amount || 0) - (asset.costDisposal || 0),
            depreciationBF: asset.depreciationBF || 0,
            depreciationCharged: asset.depreciationCharged || 0,
            depreciationDeleted: asset.depreciationDeleted || 0,
            depreciationCF: (asset.depreciationBF || 0) + (asset.depreciationCharged || 0) - (asset.depreciationDeleted || 0),
            nbvCF: ((asset.costBF || 0) + (asset.costAddition || asset.amount || 0) - (asset.costDisposal || 0)) - ((asset.depreciationBF || 0) + (asset.depreciationCharged || 0) - (asset.depreciationDeleted || 0)),
            isHP: asset.isHP || false,
            claimCA: asset.claimCA || false,
            disposalStatus: asset.disposalStatus || 'not-applicable',
            disposalPrice: asset.disposalPrice || 0,
            disposalProfitLoss: (asset.disposalPrice || 0) - (asset.costDisposal || 0) + (asset.depreciationDeleted || 0),
            controlTransferIn: asset.controlTransferIn || false,
            controlTransferOut: asset.controlTransferOut || false,
            source: 'ai-extraction',
            extractionMetadata: { extractedAt: new Date(), originalData: asset },
          });

          const savedFA = await faRecord.save();
          createdRecords.fixedAssets.push(savedFA);

          // Create HP record if applicable
          if (asset.isHP) {
            const hpData = hirePurchaseAssets?.find(hp => 
              hp.description === asset.description || 
              (hp.amount && Math.abs(hp.amount - (asset.amount || asset.costAddition || 0)) < 0.01)
            ) || asset;

            const hpRecord = new HirePurchase({
              taxFilingId: taxFilingObjectId,
              clientId: clientObjectId,
              fixedAssetId: savedFA._id,
              description: hpData.description || asset.description || '',
              assetType: hpData.assetType || asset.assetType || 'Motor Vehicle',
              yearAcquired: hpData.yearAcquired || asset.yearAcquired || new Date().getFullYear(),
              dateAcquired: hpData.dateAcquired || asset.dateAcquired || '',
              acquisitionCost: hpData.acquisitionCost || asset.costAddition || asset.amount || 0,
              remarks: hpData.remarks || asset.remarks || '',
              financingBank: hpData.financingBank || asset.financingBank || '',
              interestMethod: hpData.interestMethod || asset.interestMethod || 'undefined',
              purchasePrice: hpData.purchasePrice || asset.purchasePrice || asset.costAddition || asset.amount || 0,
              downPayment: hpData.downPayment || asset.downPayment || 0,
              financeCharges: hpData.financeCharges || asset.financeCharges || 0,
              loanPeriodMonths: hpData.loanPeriodMonths || asset.loanPeriodMonths || 60,
              monthlyPrincipal: hpData.monthlyPrincipal || asset.monthlyPrincipal || 0,
              monthlyInterest: hpData.monthlyInterest || asset.monthlyInterest || 0,
              principalBalanceBF: hpData.principalBalanceBF || asset.principalBalanceBF || 0,
              interestBalanceBF: hpData.interestBalanceBF || asset.interestBalanceBF || 0,
              loanPeriodBalance: hpData.loanPeriodBalance || asset.loanPeriodBalance || 0,
              principalPaid: hpData.principalPaid || asset.principalPaid || 0,
              interestPaid: hpData.interestPaid || asset.interestPaid || 0,
              installmentPaid: hpData.installmentPaid || asset.installmentPaid || 0,
              interestRebate: hpData.interestRebate || asset.interestRebate || 0,
              principalCF: (hpData.purchasePrice || asset.purchasePrice || asset.costAddition || asset.amount || 0) - (hpData.downPayment || asset.downPayment || 0) - (hpData.principalPaid || asset.principalPaid || 0),
              interestCF: (hpData.financeCharges || asset.financeCharges || 0) - (hpData.interestPaid || asset.interestPaid || 0),
              installmentCF: (hpData.loanPeriodMonths || asset.loanPeriodMonths || 60) - (hpData.installmentPaid || asset.installmentPaid || 0),
              claimCA: hpData.claimCA || asset.claimCA || false,
              usageType: hpData.usageType || asset.usageType || 'undefined',
              condition: hpData.condition || asset.condition || 'undefined',
              source: 'ai-extraction',
              extractionMetadata: { extractedAt: new Date(), originalData: hpData },
            });

            const savedHP = await hpRecord.save();
            savedFA.hpRecordId = savedHP._id;
            await savedFA.save();
            createdRecords.hirePurchaseAssets.push(savedHP);
          }

          // Create CA record if applicable
          if (asset.claimCA) {
            const caData = capitalAllowanceAssets?.find(ca => 
              ca.description === asset.description || 
              (ca.amount && Math.abs(ca.amount - (asset.amount || asset.costAddition || 0)) < 0.01)
            ) || asset;

            // Get or create CapitalAllowance document for this tax filing
            let capitalAllowanceDoc = await CapitalAllowance.findOne({ taxFilingId: taxFilingObjectId });
            if (!capitalAllowanceDoc) {
              capitalAllowanceDoc = new CapitalAllowance({
                taxFilingId: taxFilingObjectId,
                assets: [],
                totals: {
                  totalCost: 0,
                  totalAllowance: 0,
                  totalWDV: 0,
                  totalAssets: 0,
                },
              });
            }

            const caAsset = {
              id: new mongoose.Types.ObjectId().toString(),
              description: caData.description || asset.description || '',
              assetType: caData.assetType || asset.assetType || 'Plant & Machinery',
              yearAcquired: caData.yearAcquired || asset.yearAcquired || new Date().getFullYear(),
              dateAcquired: caData.dateAcquired || asset.dateAcquired || '',
              cost: caData.qualifyingCost || caData.qualifyingCostAddition || asset.costAddition || asset.amount || 0,
              allowanceRate: caData.aaPercentage || asset.aaPercentage || 14,
              allowanceAmount: ((caData.qualifyingCost || caData.qualifyingCostAddition || asset.costAddition || asset.amount || 0) * (caData.aaPercentage || asset.aaPercentage || 14)) / 100,
              writtenDownValue: (caData.qualifyingCost || caData.qualifyingCostAddition || asset.costAddition || asset.amount || 0) - (((caData.qualifyingCost || caData.qualifyingCostAddition || asset.costAddition || asset.amount || 0) * (caData.aaPercentage || asset.aaPercentage || 14)) / 100),
              remarks: caData.remarks || asset.remarks || '',
            };

            capitalAllowanceDoc.assets.push(caAsset);
            
            // Update totals
            capitalAllowanceDoc.totals.totalCost += caAsset.cost;
            capitalAllowanceDoc.totals.totalAllowance += caAsset.allowanceAmount;
            capitalAllowanceDoc.totals.totalWDV += caAsset.writtenDownValue;
            capitalAllowanceDoc.totals.totalAssets = capitalAllowanceDoc.assets.length;

            await capitalAllowanceDoc.save();
            
            savedFA.caRecordId = capitalAllowanceDoc._id;
            await savedFA.save();
            
            if (savedFA.hpRecordId) {
              const hpRecord = await HirePurchase.findById(savedFA.hpRecordId);
              if (hpRecord) {
                hpRecord.caRecordId = capitalAllowanceDoc._id;
                await hpRecord.save();
              }
            }

            createdRecords.capitalAllowanceAssets.push(caAsset);
          }
        } catch (error) {
          console.error('Failed to create asset record', {
            error: error.message,
            asset: asset.description,
          });
          // Continue with next asset
        }
      }
    }

    return res.json({
      success: true,
      data: createdRecords,
      message: 'Fixed Assets records created successfully',
    });
  } catch (error) {
    console.error('Create Fixed Assets records error', {
      error: error.message,
      stack: error.stack,
      taxFilingId: req.body.taxFilingId,
    });
    return res.status(500).json({
      success: false,
      error: `Failed to create records: ${error.message}`,
    });
  }
}

module.exports = {
  createFixedAssetsRecords,
};

