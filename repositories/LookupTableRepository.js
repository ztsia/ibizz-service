const BaseRepository = require('./BaseRepository');
const LookupTable = require('../models/LookupTable');

class LookupTableRepository extends BaseRepository {
  constructor() {
    super(LookupTable);
  }

  async findGroups(filter = {}) {
    const query = {};
    if (filter.category_id) query.category_id = filter.category_id;
    return this.find(query, { select: '-rows', sort: { title: 1 }, lean: true });
  }

  async findBySlug(slug) {
    return this.findOne({ slug }, { select: '-rows', lean: true });
  }

  async aggregateRows(slug, { page = 1, perPage = 10, q, count = false } = {}) {
    const pipeline = [{ $match: { slug } }, { $project: { rows: 1 } }];
    if (q) {
      pipeline.push({
        $project: {
          rows: {
            $filter: {
              input: '$rows',
              as: 'row',
              cond: {
                $let: {
                  vars: { vals: { $objectToArray: '$$row' } },
                  in: {
                    $anyElementTrue: {
                      $map: {
                        input: '$$vals',
                        as: 'kv',
                        in: {
                          $and: [
                            { $eq: [{ $type: '$$kv.v' }, 'string'] },
                            { $regexMatch: { input: '$$kv.v', regex: q, options: 'i' } },
                          ],
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });
    }
    pipeline.push({
      $project: {
        total: { $size: '$rows' },
        items: { $slice: ['$rows', (page - 1) * perPage, perPage] },
      },
    });
    const res = await this.aggregate(pipeline);
    const first = res[0] || { items: [], total: 0 };
    return count ? first : first.items;
  }

  async getItem(slug, rowId) {
    const doc = await this.model
      .findOne({ slug, 'rows.id': rowId }, { 'rows.$': 1 })
      .lean();
    if (!doc || !doc.rows || doc.rows.length === 0) return null;
    return doc.rows[0];
  }

  async pushRow(slug, row) {
    const u = await this.model.updateOne({ slug }, { $push: { rows: row } });
    return u.modifiedCount > 0;
  }

  async updateRow(slug, rowId, changes) {
    const set = {};
    Object.keys(changes).forEach((k) => {
      set[`rows.$.${k}`] = changes[k];
    });
    const res = await this.model.updateOne(
      { slug, 'rows.id': rowId },
      { $set: set },
    );
    if (res.matchedCount === 0) return null;
    return this.getItem(slug, rowId);
  }

  async pullRow(slug, rowId) {
    const doc = await this.model.findOneAndUpdate(
      { slug },
      { $pull: { rows: { id: rowId } } },
      { new: true, projection: { rows: 0 } },
    );
    return doc;
  }
}

module.exports = LookupTableRepository;

