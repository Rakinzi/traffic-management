import mongoose from 'mongoose';
import { HttpError } from '../errors.js';
import { Car } from '../models/car.js';
import { StatusChange } from '../models/statusChange.js';
import { User } from '../models/user.js';

export type EntityType = 'user' | 'car';

const models = { user: User, car: Car } as const;

/**
 * Flips isActive and records who did it. The flip is a conditional update
 * (only matches when the flag actually differs), so exactly one history row is
 * written per real change even under concurrent requests. Works on a standalone
 * mongod, so no multi-document transaction is needed.
 *
 * Deactivating an admin is applied optimistically and then verified: if no
 * active admin remains afterwards the flip is rolled back with a 409.
 */
export async function setActive(
  entityType: EntityType,
  entityId: string,
  active: boolean,
  actorId: string,
  reason?: string,
) {
  if (!mongoose.isValidObjectId(entityId)) throw new HttpError(404, 'Not found');
  const Model = models[entityType] as typeof User;

  if (entityType === 'user' && !active && new mongoose.Types.ObjectId(entityId).equals(actorId)) {
    throw new HttpError(409, 'You cannot deactivate your own account');
  }

  const flipped = await Model.findOneAndUpdate(
    { _id: entityId, isActive: !active },
    { isActive: active },
    { returnDocument: 'after' },
  );

  if (!flipped) {
    const existing = await Model.findById(entityId);
    if (!existing) throw new HttpError(404, 'Not found');
    return { changed: false, doc: existing };
  }

  if (entityType === 'user' && !active && (flipped as InstanceType<typeof User>).role === 'admin') {
    const stillActive = await User.countDocuments({ role: 'admin', isActive: true });
    if (stillActive === 0) {
      await User.updateOne({ _id: entityId }, { isActive: true });
      throw new HttpError(409, 'At least one active administrator is required');
    }
  }

  await StatusChange.create({
    entityType,
    entityId,
    active,
    changedBy: actorId,
    reason: reason || undefined,
  });
  return { changed: true, doc: flipped };
}

export async function history(entityType: EntityType, entityId: string) {
  if (!mongoose.isValidObjectId(entityId)) throw new HttpError(404, 'Not found');
  return StatusChange.find({ entityType, entityId })
    .sort({ at: -1, _id: -1 })
    .limit(100)
    .populate('changedBy', 'name username')
    .lean();
}
