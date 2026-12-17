import { DataTypes } from 'sequelize';
import type { Sequelize } from 'sequelize';

export function QmEvaluation(sequelize: Sequelize) {
  return sequelize.define('QmEvaluation', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    formId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'QmForms', key: 'id' },
    },
    agentId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'Agents', key: 'id' },
    },
    evaluatorId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'Users', key: 'id' },
    },
    callId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: 'Calls', key: 'id' },
    },
    scores: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    overallScore: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
    passed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    notes: { type: DataTypes.TEXT },
    status: {
      type: DataTypes.ENUM('draft', 'submitted', 'reviewed'),
      allowNull: false,
      defaultValue: 'draft',
    },
    submittedAt: { type: DataTypes.DATE, allowNull: true },
    reviewedAt: { type: DataTypes.DATE, allowNull: true },
  }, {
    timestamps: true,
    indexes: [
      { fields: ['formId'] },
      { fields: ['agentId'] },
      { fields: ['evaluatorId'] },
      { fields: ['status'] },
      { fields: ['createdAt'] },
    ],
  });
}
