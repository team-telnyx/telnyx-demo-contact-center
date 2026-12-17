import { DataTypes } from 'sequelize';
import type { Sequelize } from 'sequelize';

export function QmForm(sequelize: Sequelize) {
  return sequelize.define('QmForm', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    name: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT },
    sections: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    passThreshold: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 70 },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  }, {
    timestamps: true,
    indexes: [
      { fields: ['isActive'] },
      { fields: ['createdAt'] },
    ],
  });
}
