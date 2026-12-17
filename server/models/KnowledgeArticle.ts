import { DataTypes } from 'sequelize';
import type { Sequelize } from 'sequelize';

export function KnowledgeArticle(sequelize: Sequelize) {
  return sequelize.define('KnowledgeArticle', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    title: { type: DataTypes.STRING, allowNull: false },
    content: { type: DataTypes.TEXT, allowNull: false },
    category: { type: DataTypes.STRING, allowNull: false, defaultValue: 'General' },
    tags: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    keywords: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    authorId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: 'Users', key: 'id' },
    },
    status: {
      type: DataTypes.ENUM('draft', 'published', 'archived'),
      allowNull: false,
      defaultValue: 'draft',
    },
    viewCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  }, {
    timestamps: true,
    indexes: [
      { fields: ['status'] },
      { fields: ['category'] },
      { fields: ['createdAt'] },
      { fields: ['title'] },
    ],
  });
}
