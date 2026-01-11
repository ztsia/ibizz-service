const LookupTableRepository = require('../repositories/LookupTableRepository');

class LookupService {
  constructor() {
    this.repo = new LookupTableRepository();
  }

  async listGroups(category_id) {
    return this.repo.findGroups({ category_id });
  }

  async getGroup(slug) {
    return this.repo.findBySlug(slug);
  }

  async createGroup(body) {
    const exists = await this.repo.findBySlug(body.slug);
    if (exists) throw new Error('Group already exists');
    const payload = {
      slug: body.slug,
      title: body.title,
      category_id: body.category_id || null,
      short_description: body.short_description || null,
      columns_schema: Array.isArray(body.columns_schema) ? body.columns_schema : [],
      validation: body.validation || {},
      rows: [],
    };
    const created = await this.repo.create(payload);
    return created;
  }

  async updateGroup(slug, updates) {
    const doc = await this.repo.model.findOne({ slug }).lean();
    if (!doc) return null;
    if (updates.columns_schema !== undefined) {
      const count = Array.isArray(doc.rows) ? doc.rows.length : 0;
      if (count > 0) throw new Error('Cannot modify schema when table has data');
    }
    const res = await this.repo.updateOne(
      { slug },
      {
        $set: {
          title: updates.title ?? doc.title,
          short_description: updates.short_description ?? doc.short_description,
          columns_schema: updates.columns_schema ?? doc.columns_schema,
          validation: updates.validation ?? doc.validation,
          updatedAt: new Date(),
        },
      },
    );
    return res;
  }

  async deleteGroup(slug) {
    const doc = await this.repo.model.findOneAndDelete({ slug });
    return doc;
  }

  async listItems(slug, opts = {}) {
    return this.repo.aggregateRows(slug, opts);
  }

  async getItem(slug, rowId) {
    return this.repo.getItem(slug, rowId);
  }

  async createItem(slug, item) {
    const group = await this.repo.findBySlug(slug);
    const firstColumnKey = group?.columns_schema?.[0]?.key || 'code';
    if (slug === 'average-lending-rate') {
      const doc = await this.repo.model.findOne({ slug }, { rows: 1 }).lean();
      const rows = Array.isArray(doc?.rows) ? doc.rows : [];
      const y = String(item.year ?? '');
      const m = String(item.month ?? '');
      const exists = rows.some(r => String(r.year ?? '') === y && String(r.month ?? '') === m);
      if (exists) {
        throw new Error(`Item with year "${y}" and month "${m}" already exists`);
      }
    } else {
      const codeValue = item[firstColumnKey];
      if (codeValue) {
        const existing = await this.repo.aggregateRows(slug, { q: codeValue });
        const duplicate = existing?.find(row => row[firstColumnKey] === codeValue);
        if (duplicate) {
          throw new Error(`Item with ${firstColumnKey} "${codeValue}" already exists`);
        }
      }
    }

    const id = item.id ?? require('crypto').randomUUID();
    const payload = { ...item, id };
    await this.repo.pushRow(slug, payload);
    return this.repo.getItem(slug, id);
  }

  async updateItem(slug, rowId, updates) {
    if (slug === 'average-lending-rate') {
      const doc = await this.repo.model.findOne({ slug }, { rows: 1 }).lean();
      const rows = Array.isArray(doc?.rows) ? doc.rows : [];
      const current = rows.find(r => String(r.id) === String(rowId)) || {};
      const y = String((updates.year ?? current.year) ?? '');
      const m = String((updates.month ?? current.month) ?? '');
      const exists = rows.some(r => String(r.id) !== String(rowId) && String(r.year ?? '') === y && String(r.month ?? '') === m);
      if (exists) {
        throw new Error(`Item with year "${y}" and month "${m}" already exists`);
      }
    }
    return this.repo.updateRow(slug, rowId, updates);
  }

  async deleteItem(slug, rowId) {
    const existing = await this.repo.getItem(slug, rowId);
    if (!existing) return null;
    await this.repo.pullRow(slug, rowId);
    return existing;
  }

  async getTableColumns(slug) {
    const grp = await this.repo.findBySlug(slug);
    const cols = grp?.columns_schema || [];
    return cols.map((c) => {
      const name = c.key || c.name || c.label;
      let dt = String(c.type || 'text').toLowerCase();
      if (dt === 'number' || dt === 'integer' || dt === 'int') dt = 'bigint';
      else if (dt === 'double') dt = 'double';
      else if (dt === 'json') dt = 'jsonb';
      else dt = 'text';
      return { column_name: name, data_type: dt };
    });
  }

  async getGroupSchema(slug) {
    const grp = await this.repo.model
      .findOne({ slug }, { columns_schema: 1, validation: 1 })
      .lean();
    if (!grp) return null;
    return { columns_schema: grp.columns_schema || [], validation: grp.validation || {} };
  }
}

module.exports = LookupService;

