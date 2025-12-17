const BaseRepository = require('./BaseRepository')
const FAHPCAJob = require('../models/FAHPCAJob')

class FAHPCAJobRepository extends BaseRepository {
  constructor() { super(FAHPCAJob) }

  async getByFileId(fileId) {
    return this.findOne({ fileId }, { lean: true })
  }

  async createJob(data) {
    return this.create(data)
  }

  async updateStatusByFileId(fileId, update) {
    return this.updateOne({ fileId }, { ...update, updatedAt: new Date() }, { upsert: true, new: true, setDefaultsOnInsert: true })
  }
}

module.exports = FAHPCAJobRepository

